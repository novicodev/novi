import { DeliverySchema } from "@/lib/commercial/delivery";
import Link from "next/link";
import { getProjectClientInformation } from "@/lib/actions/project-client-information";
import { getProjectWorkspace } from "@/lib/actions/project-brief";
import { listProjectTasks } from "@/lib/actions/project-tasks";
import { listProjectActivity } from "@/lib/actions/project-activity";
import { listProjectAssets } from "@/lib/actions/project-assets";
import { listProjectImplementations } from "@/lib/actions/project-implementations";
import { getProjectActivationEvidence, getProjectOnboardingAccess } from "@/lib/actions/project-onboarding-admin";
import { usesSimpleProduction } from "@/invitations/production/flag";
import { deriveOrderStatus } from "@/lib/orders/orderStatus";
import { OrderHeader } from "@/components/orders/OrderHeader";
import { formatEventHeadline, nextOrderAction } from "@/lib/orders/orderHeader";
import { buildProjectPublicInvitationPath } from "@/lib/public-invitation-path";
import { ProjectWorkspaceTabs } from "./ProjectWorkspaceTabs";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { loadProjectCommercialAccess } from "@/lib/commercial/project-access";
import type { InvitationConfig } from "@/lib/validation/invitation";
import { getOrganizerAccountForProject } from "@/lib/actions/organizer-accounts";
import { getProjectAgreedTotal } from "@/lib/actions/project-agreed-total";
import { getProjectPaymentSummary, getProjectPayments } from "@/lib/payments/queries";

import { readPaymentConfiguration, type PaymentConfiguration } from "@/lib/payments/paymentConfiguration";

export const dynamic = "force-dynamic";

interface Params { id: string; }

export default async function ProjectWorkspacePage({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const initialTab = (await searchParams).tab === "pagos" ? "pagos" : "resumen";
  const result = await getProjectWorkspace(id);
  if (!result.success) {
    if (result.code === "NOT_FOUND") {
      return <div className="rounded-xl border border-dashed bg-white p-12 text-center dark:bg-zinc-950 dark:border-zinc-800"><p className="text-sm text-zinc-500">Proyecto no encontrado.</p><Link href="/admin/projects" className="mt-4 inline-flex rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-white dark:text-zinc-900">← Volver a proyectos</Link></div>;
    }
    return <div className="rounded-xl border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30"><p className="text-sm text-red-700 dark:text-red-300">{result.error} {result.code ? `(${result.code})` : ""}</p></div>;
  }
  const { project, event, brief, indicators } = result.data;
  const activationResult = await getProjectActivationEvidence(project.id);
  const clientInformation = await getProjectClientInformation(project.id);

  const [tasksResult, activityResult, assetsResult, implementationsResult, onboardingResult, organizerResult, agreedTotalResult, paymentSummaryResult, paymentHistoryResult] = await Promise.all([
    listProjectTasks(project.id),
    listProjectActivity(project.id, 100),
    listProjectAssets(project.id),
    listProjectImplementations(project.id),
    getProjectOnboardingAccess(project.id),
    getOrganizerAccountForProject(project.id),
    getProjectAgreedTotal(project.id),
    getProjectPaymentSummary(project.id),
    getProjectPayments(project.id),
  ]);

  const tasks = tasksResult.success ? tasksResult.data : [];
  const activity = activityResult.success ? activityResult.data : [];
  const assets = assetsResult.success ? assetsResult.data : [];
  const implementations = implementationsResult.success ? implementationsResult.data : [];
  const onboarding = onboardingResult.success ? onboardingResult.data : null;
  const organizerAccount = organizerResult.success ? organizerResult.data : null;
  const assignees = Array.from(new Set(tasks.map((t) => t.assignee_user_id).filter((v): v is string => !!v)));

  // Enriched: customer/package/template + derived config
  let deliveryLabel = "Por confirmar";
  let deliveryDetail: string | null = null;
  let deliveryEvidence: string | null = null;
  let customerName: string | null = null;
  let packageName: string | null = null;
  let effectiveCapabilities: string[] = [];
  let commercialError: string | null = null;
  let commercialSelection: { production: boolean; catalogDesignId: string | null; orderUpdatedAt?: string; total?: number | null; deposit?: number | null; confirmedAddons?: string[] | null } | undefined;
  let paymentConfiguration: PaymentConfiguration | null = null;
  let xvGifts: string | null = null;
  let templateName: string | null = null;
  let derivedConfig: InvitationConfig | null = null;
  // undefined = order evidence could not be read; null = project has no order.
  let orderForStatus: { status: string } | null | undefined;

  try {
    const sb = createServiceRoleClient();
    const { data: projRow, error: projectReadError } = await sb.from("projects").select("customer_id, package_id, template_id, project_mode, order_id").eq("id", project.id).maybeSingle();
    if (projectReadError || !projRow) throw new Error("Project evidence unavailable");
    if (projRow) {
      const [c, p, t] = await Promise.all([
        projRow.customer_id ? sb.from("customers").select("name").eq("id", projRow.customer_id).maybeSingle() : Promise.resolve({ data: null }),
        projRow.package_id ? sb.from("packages").select("name").eq("id", projRow.package_id).maybeSingle() : Promise.resolve({ data: null }),
        projRow.template_id ? sb.from("templates").select("name, definition_ref").eq("id", projRow.template_id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      customerName = (c as { data?: { name?: string } })?.data?.name ?? null;
      packageName = (p as { data?: { name?: string } })?.data?.name ?? null;
      const commercial = await loadProjectCommercialAccess(sb, project.id);
      effectiveCapabilities = commercial.onboardingCapabilities;
      const { data: order } = await sb.from("orders").select("updated_at,total,deposit_amount,confirmed_addons,commercial_snapshot,status").eq("id", projRow.order_id).maybeSingle();
      orderForStatus = projRow.order_id
        ? (typeof order?.status === "string" ? { status: order.status } : undefined)
        : null;
      const delivery = DeliverySchema.safeParse(order?.commercial_snapshot?.delivery);
      if (delivery.success) {
        deliveryLabel = delivery.data.destination === "astro" ? "Astro" : "Novi";
        const variant = order?.commercial_snapshot?.variant?.id;
        deliveryDetail = typeof variant === "string" ? `Variante confirmada: ${variant}`
          : order?.commercial_snapshot?.variant === null ? "Sin variante acordada" : "Variante por confirmar";
        if (delivery.data.destination === "novi") deliveryDetail = `${deliveryDetail ?? ""} · Release: ${delivery.data.release.implementationKey}@${delivery.data.release.version}`;
        else deliveryEvidence = delivery.data.availabilityEvidence ?? null;
      }
      paymentConfiguration = readPaymentConfiguration(order?.commercial_snapshot, order?.deposit_amount);
      commercialSelection = { total: order?.total, deposit: order?.deposit_amount, confirmedAddons: order?.confirmed_addons, orderUpdatedAt: order?.updated_at, production: commercial.production || (!onboarding && projRow.project_mode === "shared-runtime"), catalogDesignId: commercial.catalogDesignId };
      const td = (t as { data?: { name?: string | null; definition_ref?: string } })?.data;
      templateName = td?.name ?? td?.definition_ref ?? null;
    }
    if (event) {
      const { data: evRow } = await sb.from("events").select("invitation_config, form_answers, draft_config").eq("id", event.id).maybeSingle();
      const cfg = (evRow as { invitation_config?: unknown; draft_config?: unknown })?.invitation_config ?? (evRow as { invitation_config?: unknown; draft_config?: unknown })?.draft_config ?? null;
      if (cfg && typeof cfg === "object") derivedConfig = cfg as InvitationConfig;
      xvGifts = (evRow as { form_answers?: { xvGifts?: string } })?.form_answers?.xvGifts ?? null;
    }
  } catch {
    commercialError = "No pudimos verificar el alcance y los permisos efectivos. Recarga antes de operar.";
  }

  const orderStatus = orderForStatus === undefined || commercialError
    ? null
    : deriveOrderStatus({
        order: orderForStatus,
        project: { status: project.status },
        event: event
          ? { status: event.status, draftFingerprint: event.draftFingerprint, publishedFingerprint: event.publishedFingerprint }
          : null,
      });

  const simpleProduction = usesSimpleProduction(commercialSelection?.catalogDesignId);
  const nextAction = nextOrderAction(orderStatus?.status ?? null, {
    projectId: project.id,
    publicPath: buildProjectPublicInvitationPath(project.slug),
    simpleProduction,
  });

  return (
    <div className="space-y-6">
      <Link href="/admin/projects" className="text-sm text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200">← Proyectos</Link>
      <OrderHeader
        customerName={customerName}
        slug={project.slug}
        eventHeadline={formatEventHeadline(event?.eventType ?? null, event?.eventDate ?? null)}
        status={orderStatus}
        action={nextAction}
      />
      <div className="text-sm">
        <p>Destino de entrega: {deliveryLabel}</p>
        {deliveryDetail && <p className="mt-1">{deliveryDetail}</p>}
        {deliveryEvidence && <p className="mt-1 whitespace-pre-wrap">Disponibilidad Astro confirmada: {deliveryEvidence}</p>}
      </div>

      <ProjectWorkspaceTabs
        key={`${project.id}-${initialTab}`}
        initialTab={initialTab}
        project={project}
        event={event}
        brief={brief as never}
        indicators={indicators}
        activationEvidence={activationResult.success ? activationResult.data : null}
        activationError={activationResult.success ? commercialError : activationResult.error}
        onboardingError={onboardingResult.success ? null : onboardingResult.error}
        organizerError={organizerResult.success ? null : organizerResult.error}
        onboarding={onboarding}
        commercialSelection={commercialSelection}
        activity={activity as never[]}
        assets={assets}
        assetsError={assetsResult.success ? null : assetsResult.error}
        clientInformation={clientInformation}
        tasks={tasks as never[]}
        implementations={implementations as never[]}
        assignees={assignees}
        customerName={customerName}
        packageName={packageName}
        agreedTotal={agreedTotalResult.success ? agreedTotalResult.data.total : null}
        paymentConfiguration={paymentConfiguration}
        paymentSummary={paymentSummaryResult.success ? paymentSummaryResult.data : null}
        paymentSummaryError={paymentSummaryResult.success ? null : paymentSummaryResult.error}
        paymentHistory={paymentHistoryResult.success ? paymentHistoryResult.data : null}
        paymentHistoryError={paymentHistoryResult.success ? null : paymentHistoryResult.error}
        templateName={templateName}
        derivedConfig={derivedConfig}
        organizerAccount={organizerAccount}
        effectiveCapabilities={effectiveCapabilities}
        xvGifts={xvGifts}
        simpleProduction={simpleProduction}
      />
    </div>
  );
}
