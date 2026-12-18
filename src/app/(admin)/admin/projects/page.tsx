import Link from "next/link";
import { createClient, createServiceRoleClient } from "@/lib/supabase/server";
import { getProjectPaymentSummaries } from "@/lib/payments/queries";
import type { ProjectPaymentSummary } from "@/lib/payments/types";
import { deriveOrderStatus } from "@/lib/orders/orderStatus";
import { ProjectListClient } from "./ProjectListClient";

export const dynamic = "force-dynamic";

export default async function AdminProjectsPage({
  searchParams,
}: {
  searchParams?: Promise<{ filter?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const filter = resolvedParams?.filter;
  // Map dashboard KPI filter -> initial status for the client filter bar
  const filterToStatus: Record<string, string> = {
    listo: "ready",
    revision: "review",
    "en-diseno": "in_progress",
    borrador: "draft",
  };
  const initialStatus = filter ? (filterToStatus[filter] ?? filter) : undefined;
  const initialOnboardingFilter = filter === "onboarding-activo" ? "active" : undefined;

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return (
      <div className="rounded-xl border bg-white p-6 dark:bg-zinc-950 dark:border-zinc-800">
        <p className="text-sm text-zinc-500">
          Supabase no configurado. Define NEXT_PUBLIC_SUPABASE_URL y
          NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local.
        </p>
      </div>
    );
  }

  // Attempt service role for richer joins, fallback to anon client
  let serviceSupabase: ReturnType<typeof createServiceRoleClient> | null = null;
  try {
    serviceSupabase = createServiceRoleClient();
  } catch {
    serviceSupabase = null;
  }
  const db = serviceSupabase ?? supabase;

  const [{ data: projects, error }, { data: events }, { data: onboardings }, { data: activities }] = await Promise.all([
    db.from("projects").select("id, slug, status, updated_at, customer_id, order_id, package_id, template_id").order("updated_at", { ascending: false }),
    db.from("events").select("project_id, status, runtime_draft_fingerprint, runtime_published_fingerprint").not("project_id", "is", null),
    db.from("project_onboarding_access").select("project_id, status, last_used_at, updated_at"),
    db.from("project_activity").select("project_id, occurred_at, event_type").order("occurred_at", { ascending: false }).limit(500),
  ]);

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30">
        <p className="text-sm text-red-700 dark:text-red-300">Error al cargar proyectos: {error.message}</p>
      </div>
    );
  }

  const projectIds = (projects ?? []).map((project) => project.id as string);
  const paymentSummariesResult = projectIds.length
    ? await getProjectPaymentSummaries(projectIds)
    : { success: true as const, data: new Map<string, ProjectPaymentSummary>() };

  // Enrich customers/packages/templates via separate queries (robust to missing FK joins)
  const customerIds = [...new Set((projects ?? []).map((p) => p.customer_id).filter(Boolean))];
  const packageIds = [...new Set((projects ?? []).map((p) => p.package_id).filter(Boolean))];
  const orderIds = [...new Set((projects ?? []).map((p) => p.order_id).filter(Boolean))];
  const templateIds = [...new Set((projects ?? []).map((p) => p.template_id).filter(Boolean))];

  const [{ data: customers }, { data: packages }, { data: templates }, { data: orders }] = await Promise.all([
    customerIds.length ? db.from("customers").select("id, name").in("id", customerIds) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    packageIds.length ? db.from("packages").select("id, name").in("id", packageIds) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    templateIds.length ? db.from("templates").select("id, name, definition_ref").in("id", templateIds) : Promise.resolve({ data: [] as { id: string; name: string | null; definition_ref: string }[] }),
    orderIds.length ? db.from("orders").select("id, total, status").in("id", orderIds) : Promise.resolve({ data: [] as { id: string; total: number | null; status: string }[] }),
  ]);

  const customerMap = new Map((customers ?? []).map((c) => [c.id, c.name as string]));
  const packageMap = new Map((packages ?? []).map((p) => [p.id, p.name as string]));
  const orderTotalMap = new Map((orders ?? []).map((order) => [order.id, (order.total as number | null) ?? null]));
  const templateMap = new Map((templates ?? []).map((t) => [t.id, (t.name as string | null) ?? (t.definition_ref as string)]));
  const orderStatusMap = new Map((orders ?? []).map((order) => [order.id, order.status as string]));
  const eventRowByProject = new Map((events ?? []).map((ev) => [ev.project_id as string, ev]));
  const eventByProject = new Map((events ?? []).map((ev) => [ev.project_id as string, ev.status as string]));
  const onboardingByProject = new Map((onboardings ?? []).map((o) => [o.project_id as string, o]));
  const lastActivityByProject = new Map<string, { occurred_at: string; event_type: string }>();
  for (const a of activities ?? []) {
    const pid = a.project_id as string;
    if (!lastActivityByProject.has(pid)) lastActivityByProject.set(pid, { occurred_at: a.occurred_at as string, event_type: a.event_type as string });
  }

  const enriched = (projects ?? []).map((p) => ({
    id: p.id as string,
    slug: p.slug as string,
    status: p.status as string,
    updated_at: p.updated_at as string,
    customerName: customerMap.get(p.customer_id as string) ?? null,
    packageName: packageMap.get(p.package_id as string) ?? null,
    agreedTotal: orderTotalMap.get(p.order_id as string) ?? null,
    templateName: templateMap.get(p.template_id as string) ?? null,
    eventStatus: eventByProject.get(p.id as string) ?? null,
    onboardingStatus: (onboardingByProject.get(p.id as string)?.status as string | undefined) ?? null,
    onboardingLastUsedAt: (onboardingByProject.get(p.id as string)?.last_used_at as string | null) ?? null,
    lastActivityAt: lastActivityByProject.get(p.id as string)?.occurred_at ?? null,
    lastActivityType: lastActivityByProject.get(p.id as string)?.event_type ?? null,
    paymentSummary: paymentSummariesResult.success ? paymentSummariesResult.data.get(p.id as string) ?? null : null,
    orderStatus: (() => {
      const orderStatus = p.order_id ? orderStatusMap.get(p.order_id as string) : undefined;
      // An order that could not be read is unknown, not absent: skip the label.
      if (p.order_id && orderStatus === undefined) return null;
      const ev = eventRowByProject.get(p.id as string);
      return deriveOrderStatus({
        order: orderStatus ? { status: orderStatus } : null,
        project: { status: p.status as string },
        event: ev
          ? {
              status: ev.status as string,
              draftFingerprint: (ev.runtime_draft_fingerprint as string | null) ?? null,
              publishedFingerprint: (ev.runtime_published_fingerprint as string | null) ?? null,
            }
          : null,
      });
    })(),
  }));

  // KPI: status counts + onboarding activos
  const statusCounts: Record<string, number> = {};
  for (const p of enriched) statusCounts[p.status] = (statusCounts[p.status] ?? 0) + 1;
  const onboardingActive = [...onboardingByProject.values()].filter((o) => (o.status as string) === "active").length;
  const total = enriched.length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight">Proyectos</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Gestiona el ciclo de producción. Filtra, busca y revisa el onboarding sin lenguaje técnico.
          </p>
        </div>
        <Link href="/admin/projects/new" className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/80">
          Crear proyecto
        </Link>
      </div>

      {/* KPI header */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
          <p className="text-xs font-medium text-muted-foreground">Total</p>
          <p className="mt-1 text-2xl font-semibold">{total}</p>
        </div>
        <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
          <p className="text-xs font-medium text-muted-foreground">Borrador</p>
          <p className="mt-1 text-2xl font-semibold">{statusCounts.draft ?? 0}</p>
        </div>
        <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
          <p className="text-xs font-medium text-muted-foreground">Listo</p>
          <p className="mt-1 text-2xl font-semibold">{statusCounts.ready ?? 0}</p>
        </div>
        <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
          <p className="text-xs font-medium text-muted-foreground">En diseño</p>
          <p className="mt-1 text-2xl font-semibold">{statusCounts.in_progress ?? 0}</p>
        </div>
        <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
          <p className="text-xs font-medium text-muted-foreground">Revisión / Aprobado</p>
          <p className="mt-1 text-2xl font-semibold">{(statusCounts.review ?? 0) + (statusCounts.approved ?? 0)}</p>
        </div>
        <div className="rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200 dark:bg-amber-950/20 dark:ring-amber-900">
          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">Onboarding activos</p>
          <p className="mt-1 text-2xl font-semibold text-amber-800 dark:text-amber-200">{onboardingActive}</p>
        </div>
      </div>

      {enriched.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-white p-12 text-center dark:bg-zinc-950 dark:border-zinc-800">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Aún no hay proyectos. Crea el primero para comenzar.</p>
        </div>
      ) : (
        <ProjectListClient
          projects={enriched}
          initialStatus={initialStatus}
          initialOnboardingFilter={initialOnboardingFilter}
          financialSummaryError={paymentSummariesResult.success ? null : paymentSummariesResult.error}
        />
      )}
    </div>
  );
}
