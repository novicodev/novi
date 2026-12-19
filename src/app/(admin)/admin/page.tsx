import Link from "next/link";
import { orderTabHref } from "@/lib/orders/orderTabs";
import { createClient, createServiceRoleClient } from "@/lib/supabase/server";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { getDashboardCommercialSteps } from "@/lib/actions/dashboard-commercial-steps";
import { requestCommercialReason } from "@/lib/project-workspace/nextCommercialStep";
import { formatRelative } from "@/lib/human-time";

export const dynamic = "force-dynamic";

type NextStepItem = {
  key: string;
  urgencyDays: number;
  title: string;
  subtitle: string;
  href: string;
  ctaLabel: string;
  tone: "amber" | "emerald" | "blue" | "zinc";
};

const EVENT_TYPE_LABEL: Record<string, string> = {
  boda: "Boda",
  xv: "XV",
  cumpleanos: "Cumpleaños",
  "first-communion": "Primera Comunión", otro: "Otro",
};

function formatDateHeader(d: Date): string {
  try {
    return d.toLocaleDateString("es-CO", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function daysBetween(iso: string | null | undefined, nowMs: number): number {
  if (!iso) return 999;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 999;
  const diff = nowMs - t;
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

function actorLabel(kind: string | null | undefined): string {
  if (kind === "admin") return "Admin";
  if (kind === "client") return "Cliente";
  if (kind === "system") return "Sistema";
  if (kind === "legacy") return "—";
  return kind ?? "—";
}

function eventLabel(eventType: string): string {
  const map: Record<string, string> = {
    project_created: "Proyecto creado",
    project_created_from_request: "Proyecto desde solicitud",
    project_created_directly: "Proyecto directo",
    project_status_changed: "Estado cambiado",
    client_onboarding_completed: "Onboarding completado",
    task_created: "Tarea creada",
    task_updated: "Tarea actualizada",
    task_deleted: "Tarea eliminada",
    brief_updated: "Brief actualizado",
  };
  return map[eventType] ?? eventType;
}

export default async function AdminDashboardPage({ searchParams }: {
  searchParams: Promise<{ steps?: string }>;
}) {
  const gate = await requireAdminGate();
  if (!gate.authorized) return <p role="alert">Autorización de administrador requerida.</p>;
  const showAllSteps = (await searchParams).steps === "all";
  const now = new Date();
  const nowMs = now.getTime();
  const oneDayAgoIso = new Date(nowMs - 24 * 60 * 60 * 1000).toISOString();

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

  let serviceSupabase: ReturnType<typeof createServiceRoleClient> | null = null;
  try {
    serviceSupabase = createServiceRoleClient();
  } catch {
    serviceSupabase = null;
  }
  const db = serviceSupabase ?? supabase;

  const [
    { data: serviceRequests, error: srError, count: srCount },
    { data: projects, error: projError, count: projCount },
    { data: onboardings, error: onboardError, count: onboardCount },
    { data: activities, error: actError },
  ] = await Promise.all([
    db
      .from("service_requests")
      .select("id, public_ref, contact_name, event_type, status, created_at, project_id", { count: "exact" })
      .order("created_at", { ascending: true }),
    db
      .from("projects")
      .select("id, slug, status, updated_at, customer_id", { count: "exact" })
      .order("updated_at", { ascending: false }),
    db
      .from("project_onboarding_access")
      .select("project_id, status, last_used_at, created_at, updated_at", { count: "exact" }),
    db
      .from("project_activity")
      .select("id, project_id, actor_kind, event_type, occurred_at, metadata")
      .order("occurred_at", { ascending: false })
      .limit(5),
  ]);

  const hasError = srError || projError || onboardError || actError;
  if (hasError) {
    const msg =
      (srError?.message ?? projError?.message ?? onboardError?.message ?? actError?.message) ??
      "Error desconocido";
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30">
        <p className="text-sm text-red-700 dark:text-red-300">Error al cargar el dashboard: {msg}</p>
        <Link href="/admin" className="mt-3 inline-flex text-sm underline">Reintentar</Link>
      </div>
    );
  }

  const allRequests = (serviceRequests ?? []) as Array<{
    id: string;
    public_ref: string;
    contact_name: string;
    event_type: string;
    status: string;
    created_at: string;
    project_id: string | null;
  }>;

  const allProjects = (projects ?? []) as Array<{
    id: string;
    slug: string;
    status: string;
    updated_at: string;
    customer_id: string | null;
  }>;

  const allOnboardings = (onboardings ?? []) as Array<{
    project_id: string;
    status: string;
    last_used_at: string | null;
    created_at: string;
    updated_at: string;
  }>;

  const recentActivity = (activities ?? []) as Array<{
    id: string;
    project_id: string;
    actor_kind: string | null;
    event_type: string;
    occurred_at: string;
    metadata: Record<string, unknown> | null;
  }>;

  // KPI counts
  const porCalificarCount = allRequests.filter(
    (r) => r.status === "new" || r.status === "contacted",
  ).length;

  // Onboardings esperando >1 día: last_used_at null or < oneDayAgo
  const onboardingsWaiting = allOnboardings.filter((o) => {
    if (o.status !== "active") return false;
    const ref = o.last_used_at ?? o.created_at ?? o.updated_at;
    if (!ref) return true;
    return new Date(ref).toISOString() < oneDayAgoIso;
  });

  const readyCount = allProjects.filter((p) => p.status === "ready").length;
  const reviewCount = allProjects.filter((p) => p.status === "review").length;
  const activeOnboardingCount = allOnboardings.filter((o) => o.status === "active").length;

  // Enrichment for next steps: customer names, project slugs
  const customerIds = [...new Set(allProjects.map((p) => p.customer_id).filter(Boolean as unknown as (v: string | null) => v is string))];
  const { data: customers } = customerIds.length
    ? await db.from("customers").select("id, name").in("id", customerIds)
    : { data: [] as Array<{ id: string; name: string }> };
  const customerMap = new Map((customers ?? []).map((c) => [c.id as string, c.name as string]));
  const projectById = new Map(allProjects.map((p) => [p.id, p]));

  const commercialSteps: Record<string, import("@/lib/project-workspace/nextCommercialStep").CommercialStep> = {};
  const commercialErrors: string[] = [];
  if ((srCount ?? 0) > allRequests.length || (projCount ?? 0) > allProjects.length || (onboardCount ?? 0) > allOnboardings.length) {
    commercialErrors.push("No disponible: la consulta devolvió una lista parcial; revisa Solicitudes y Proyectos");
  }
  for (let offset = 0; offset < allProjects.length; offset += 500) {
    const result = await getDashboardCommercialSteps(allProjects.slice(offset, offset + 500).map((p) => p.id));
    if (result.success) {
      Object.assign(commercialSteps, result.data);
      commercialErrors.push(...(result.warnings ?? []));
    }
    else {
      commercialErrors.push(result.error);
      for (const p of allProjects.slice(offset, offset + 500)) {
        commercialSteps[p.id] = { reason: "Por confirmar: condición comercial no disponible", ctaLabel: "Revisar activación", destination: "activacion" };
      }
    }
  }

  // Preserve the existing oldest-first ordering; show five unless expanded.
  const nextSteps: NextStepItem[] = [];

  for (const r of allRequests) {
    const commercialReason = requestCommercialReason(r);
    if (!commercialReason && (r.project_id || !["new", "contacted"].includes(r.status))) continue;
    const d = daysBetween(r.created_at, nowMs);
    nextSteps.push({
      key: `req-${r.id}`,
      urgencyDays: d,
      title: `Solicitud de ${r.contact_name} (${EVENT_TYPE_LABEL[r.event_type] ?? r.event_type})`,
      subtitle: commercialReason ?? (d === 0 ? "hoy — sin calificar" : `hace ${d} día${d !== 1 ? "s" : ""} sin calificar`),
      href: `/admin/requests/${r.id}`,
      ctaLabel: commercialReason ? (r.status === "qualified" ? "Revisar pedido" : "Revisar vínculo") : "Calificar",
      tone: "amber",
    });
  }

  for (const p of allProjects) {
    const step = commercialSteps[p.id];
    if (!step) continue;
    nextSteps.push({
      key: `commercial-${p.id}`, urgencyDays: daysBetween(p.updated_at, nowMs),
      title: `Proyecto ${customerMap.get(p.customer_id ?? "") ?? p.slug}`,
      subtitle: step.reason, ctaLabel: step.ctaLabel, tone: "amber",
      href: step.destination === "pagos" ? orderTabHref(p.id, "pagos") : step.destination === "activacion" ? orderTabHref(p.id, "datos", "activacion") : orderTabHref(p.id, "resumen"),
    });
  }

  for (const o of onboardingsWaiting) {
    if (commercialSteps[o.project_id]) continue;
    const p = projectById.get(o.project_id);
    const ref = o.last_used_at ?? o.created_at ?? o.updated_at;
    const d = daysBetween(ref, nowMs);
    const customerName = p ? (customerMap.get(p.customer_id ?? "") ?? p.slug) : o.project_id.slice(0, 8);
    nextSteps.push({
      key: `onb-${o.project_id}`,
      urgencyDays: d,
      title: `Proyecto ${customerName} — onboarding esperando`,
      subtitle: d === 0 ? "esperando info" : `esperando hace ${d} día${d !== 1 ? "s" : ""}`,
      href: `/admin/projects/${o.project_id}`,
      ctaLabel: "Abrir",
      tone: "amber",
    });
  }

  for (const p of allProjects.filter((x) => x.status === "ready" && !commercialSteps[x.id])) {
    const d = daysBetween(p.updated_at, nowMs);
    const customerName = customerMap.get(p.customer_id ?? "") ?? p.slug;
    nextSteps.push({
      key: `ready-${p.id}`,
      urgencyDays: Math.max(0, d - 0.5), // slight de-priority vs waiting items
      title: `Proyecto ${customerName} — listo para diseñar`,
      subtitle: "listo para pasar a diseño",
      href: `/admin/projects/${p.id}`,
      ctaLabel: "Abrir",
      tone: "emerald",
    });
  }

  nextSteps.sort((a, b) => b.urgencyDays - a.urgencyDays);
  const topSteps = showAllSteps ? nextSteps : nextSteps.slice(0, 5);

  // Project slug map for activity (fallback to short id)
  const activityProjectIds = [...new Set(recentActivity.map((a) => a.project_id))];
  const extraProjectIds = activityProjectIds.filter((id) => !projectById.has(id));
  let extraProjectMap = new Map<string, { slug: string }>();
  if (extraProjectIds.length) {
    const { data: extraProjects } = await db
      .from("projects")
      .select("id, slug")
      .in("id", extraProjectIds);
    extraProjectMap = new Map(
      ((extraProjects ?? []) as Array<{ id: string; slug: string }>).map((p) => [p.id, { slug: p.slug }]),
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Resumen de trabajo</h1>
        <p className="mt-1 text-sm capitalize text-zinc-500 dark:text-zinc-400">
          {formatDateHeader(now)}
        </p>
      </div>

      {/* KPIs grid */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link
          href="/admin/projects"
          className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 transition hover:bg-accent/50 hover:ring-foreground/20"
        >
          <p className="text-xs font-medium text-muted-foreground">Proyectos</p>
          <p className="mt-1 text-2xl font-semibold">{allProjects.length}</p>
          <p className="mt-1 text-xs text-zinc-500">en producción</p>
        </Link>

        <Link
          href="/admin/requests"
          className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 transition hover:bg-accent/50 hover:ring-foreground/20"
        >
          <p className="text-xs font-medium text-muted-foreground">Solicitudes</p>
          <p className="mt-1 text-2xl font-semibold">{allRequests.length}</p>
          <p className="mt-1 text-xs text-zinc-500">recibidas en total</p>
        </Link>

        <Link
          href="/admin/requests?filter=por-calificar"
          className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 transition hover:bg-accent/50 hover:ring-foreground/20"
        >
          <p className="text-xs font-medium text-muted-foreground">Solicitudes por calificar</p>
          <p className="mt-1 text-2xl font-semibold">{porCalificarCount}</p>
          <p className="mt-1 text-xs text-zinc-500">requieren seguimiento</p>
        </Link>

        <Link
          href="/admin/projects?filter=onboarding-activo"
          className="rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200 transition hover:bg-amber-100 dark:bg-amber-950/20 dark:ring-amber-900 dark:hover:bg-amber-950/30"
        >
          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">Onboardings esperando info</p>
          <p className="mt-1 text-2xl font-semibold text-amber-800 dark:text-amber-200">{activeOnboardingCount}</p>
          <p className="mt-1 text-xs text-amber-700/70 dark:text-amber-300/70">pendientes de completar</p>
        </Link>

        <Link
          href="/admin/projects?filter=listo"
          className="rounded-xl bg-emerald-50 p-4 ring-1 ring-emerald-200 transition hover:bg-emerald-100 dark:bg-emerald-950/20 dark:ring-emerald-900 dark:hover:bg-emerald-950/30"
        >
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Listos para diseñar</p>
          <p className="mt-1 text-2xl font-semibold text-emerald-800 dark:text-emerald-200">{readyCount}</p>
          <p className="mt-1 text-xs text-emerald-700/70 dark:text-emerald-300/70">pueden pasar a diseño</p>
        </Link>

        <Link
          href="/admin/projects?filter=revision"
          className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 transition hover:bg-accent/50 hover:ring-foreground/20"
        >
          <p className="text-xs font-medium text-muted-foreground">En revisión</p>
          <p className="mt-1 text-2xl font-semibold">{reviewCount}</p>
          <p className="mt-1 text-xs text-zinc-500">pendientes de revisión</p>
        </Link>
      </div>

      {/* Próximos pasos */}
      <section id="proximos-pasos" className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
        <h2 className="text-sm font-semibold">Próximos pasos</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">Lo que requiere atención primero.</p>

        {commercialErrors.length > 0 && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {Array.from(new Set(commercialErrors)).join(". ")}. Los pendientes comerciales están por confirmar.{" "}
            <Link href="/admin" className="underline">Reintentar</Link>
          </p>
        )}
        {topSteps.length === 0 && commercialErrors.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed bg-zinc-50 p-8 text-center dark:bg-zinc-900 dark:border-zinc-800">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">Todo al día. No hay pendientes urgentes.</p>
            <Link
              href="/admin/requests/new"
              className="mt-3 inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              ＋ Nueva solicitud
            </Link>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-800">
            {topSteps.map((item) => (
              <li key={item.key} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium">{item.title}</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{item.subtitle}</p>
                </div>
                <Link
                  href={item.href}
                  className={
                    item.tone === "amber"
                      ? "inline-flex shrink-0 items-center justify-center rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-zinc-900"
                      : item.tone === "emerald"
                        ? "inline-flex shrink-0 items-center justify-center rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                        : "inline-flex shrink-0 items-center justify-center rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  }
                >
                  {item.ctaLabel}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {nextSteps.length > 5 && (
          <Link href={showAllSteps ? "/admin#proximos-pasos" : "/admin?steps=all#proximos-pasos"} className="mt-4 inline-flex text-sm font-medium text-primary underline">
            {showAllSteps ? "Mostrar primeros 5" : `Ver todos (${nextSteps.length - 5} más)`}
          </Link>
        )}
      </section>

      {/* Actividad reciente */}
      <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
        <h2 className="text-sm font-semibold">Actividad reciente</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">Cambios recientes en tus proyectos.</p>

        {recentActivity.length === 0 ? (
          <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">Aún no hay actividad registrada.</p>
        ) : (
          <ul className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-800">
            {recentActivity.map((a) => {
              const proj = projectById.get(a.project_id) ?? extraProjectMap.get(a.project_id);
              const slug = proj?.slug ?? a.project_id.slice(0, 8);
              return (
                <li key={a.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm">
                      <span className="font-medium">{eventLabel(a.event_type)}</span>
                      <span className="text-zinc-500 dark:text-zinc-400"> · /{slug}</span>
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {actorLabel(a.actor_kind)} · {formatRelative(a.occurred_at)}
                    </p>
                  </div>
                  <Link
                    href={`/admin/projects/${a.project_id}`}
                    className="shrink-0 text-xs font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Ver
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Atajos */}
      <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/requests"
          className="inline-flex items-center justify-center rounded-xl border bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-800 dark:hover:bg-zinc-800"
        >
          Ver solicitudes
        </Link>
        <Link
          href="/admin/projects"
          className="inline-flex items-center justify-center rounded-xl border bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-800 dark:hover:bg-zinc-800"
        >
          Ver proyectos
        </Link>
      </div>
    </div>
  );
}
