import { DeliverySchema } from "@/lib/commercial/delivery";
import Link from "next/link";
import { getProjectClientInformation } from "@/lib/actions/project-client-information";
import { getProjectWorkspace } from "@/lib/actions/project-brief";
import { listProjectAssets } from "@/lib/actions/project-assets";
import { loadProjectEventCorrection } from "@/app/(admin)/admin/events/[id]/edit/loadProjectEventCorrection";
import { parseOrderTab } from "@/lib/orders/orderTabs";
import { loadOrderTabData } from "@/lib/orders/orderTabData";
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
import { loadEventGuestList } from "@/lib/guests/eventGuestList";
import { getOrganizerAccountForProject } from "@/lib/actions/organizer-accounts";
import { getProjectAgreedTotal } from "@/lib/actions/project-agreed-total";
import { getProjectPaymentSummary, getProjectPayments } from "@/lib/payments/queries";

import { activationProgress } from "@/lib/payments/activationProgress";
import { readPaymentConfiguration, type PaymentConfiguration } from "@/lib/payments/paymentConfiguration";

export const dynamic = "force-dynamic";

interface Params { id: string; }

export default async function ProjectWorkspacePage({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<{ tab?: string | string[] }> }) {
  const { id } = await params;
  const tab = parseOrderTab((await searchParams).tab);
  const result = await getProjectWorkspace(id);
  if (!result.success) {
    if (result.code === "NOT_FOUND") {
      return <div className="rounded-xl border border-dashed bg-white p-12 text-center dark:bg-zinc-950 dark:border-zinc-800"><p className="text-sm text-zinc-500">Proyecto no encontrado.</p><Link href="/admin/projects" className="mt-4 inline-flex rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-white dark:text-zinc-900">← Volver a proyectos</Link></div>;
    }
    return <div className="rounded-xl border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30"><p className="text-sm text-red-700 dark:text-red-300">{result.error} {result.code ? `(${result.code})` : ""}</p></div>;
  }
  const { project, event, brief, indicators } = result.data;
  // Only the open tab's reads run (#375). Tasks, activity and implementations
  // are no longer shown; their tables stay and project_activity is still written.
  const tabData = await loadOrderTabData(tab, { projectId: project.id, eventId: event?.id ?? null }, {
    activation: getProjectActivationEvidence,
    onboarding: getProjectOnboardingAccess,
    clientInformation: getProjectClientInformation,
    assets: listProjectAssets,
    correction: loadProjectEventCorrection,
    organizer: getOrganizerAccountForProject,
    agreedTotal: getProjectAgreedTotal,
    paymentSummary: getProjectPaymentSummary,
    paymentHistory: getProjectPayments,
    guests: loadEventGuestList,
  });
  const { activation: activationResult, onboarding: onboardingResult, assets: assetsResult, correction: correctionResult, organizer: organizerResult, agreedTotal: agreedTotalResult, paymentSummary: paymentSummaryResult, paymentHistory: paymentHistoryResult } = tabData;
  const onboarding = onboardingResult?.success ? onboardingResult.data : null;
  const errorOf = (result: { success: boolean; error?: string } | null | undefined) => result && !result.success ? (result.error ?? "Error") : null;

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
  let legacyEvent = false;
  let templateName: string | null = null;
  let derivedConfig: InvitationConfig | null = null;
  // undefined = order evidence could not be read; null = project has no order.
  let orderForStatus: { status: string } | null | undefined;

  try {
    const sb = createServiceRoleClient();
    const { data: projRow, error: projectReadError } = await sb.from("projects").select("customer_id, package_id, template_id, project_mode, order_id").eq("id", project.id).maybeSingle();
    if (projectReadError || !projRow) throw new Error("Project evidence unavailable");
    if (projRow) {
      legacyEvent = projRow.project_mode !== "shared-runtime";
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
          ? { status: event.status, draftFingerprint: event.draftFingerprint, publishedFingerprint: event.publishedFingerprint, draftStale: event.runtimeDraftStale }
          : null,
      });

  const simpleProduction = usesSimpleProduction(commercialSelection?.catalogDesignId);
  // The header's next step depends on the payment, whatever tab is open.
  let readyToActivate = false;
  if (orderStatus?.status === "pending_payment") {
    const [activation, summary] = await Promise.all([
      activationResult ?? getProjectActivationEvidence(project.id),
      paymentSummaryResult ?? getProjectPaymentSummary(project.id),
    ]);
    readyToActivate = activationProgress(
      activation.success ? activation.data : null,
      summary.success ? summary.data.paidAmount : null,
      false,
    ).next === "activate";
  }
  const nextAction = nextOrderAction(orderStatus?.status ?? null, {
    projectId: project.id,
    publicPath: buildProjectPublicInvitationPath(project.slug),
    readyToActivate,
    hasUnpublishedChanges: orderStatus?.hasUnpublishedChanges,
  });

  return (
    <div className="space-y-6">
      <Link href="/admin/projects" className="text-sm text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200">← Pedidos</Link>
      <OrderHeader
        customerName={customerName}
        slug={project.slug}
        eventHeadline={formatEventHeadline(event?.eventType ?? null, event?.eventDate ?? null)}
        status={orderStatus}
        action={nextAction}
      />

      <ProjectWorkspaceTabs
        tab={tab}
        project={project}
        event={event}
        brief={brief as never}
        indicators={indicators}
        customerName={customerName}
        packageName={packageName}
        templateName={templateName}
        derivedConfig={derivedConfig}
        delivery={{ label: deliveryLabel, detail: deliveryDetail, evidence: deliveryEvidence }}
        commercialError={commercialError}
        commercialSelection={commercialSelection}
        effectiveCapabilities={effectiveCapabilities}
        xvGifts={xvGifts}
        simpleProduction={simpleProduction}
        legacyEvent={legacyEvent}
        activationEvidence={activationResult?.success ? activationResult.data : null}
        activationError={activationResult ? (activationResult.success ? commercialError : activationResult.error) : commercialError}
        onboarding={onboarding}
        onboardingError={errorOf(onboardingResult)}
        agreedTotal={agreedTotalResult?.success ? agreedTotalResult.data.total : null}
        paymentSummary={paymentSummaryResult?.success ? paymentSummaryResult.data : null}
        paymentSummaryError={errorOf(paymentSummaryResult)}
        paymentConfiguration={paymentConfiguration}
        paymentHistory={paymentHistoryResult?.success ? paymentHistoryResult.data : null}
        paymentHistoryError={errorOf(paymentHistoryResult)}
        clientInformation={tabData.clientInformation}
        assets={assetsResult?.success ? assetsResult.data : []}
        assetsError={errorOf(assetsResult)}
        correction={correctionResult?.success ? correctionResult.data : null}
        correctionError={errorOf(correctionResult)}
        organizerAccount={organizerResult?.success ? organizerResult.data : null}
        organizerError={errorOf(organizerResult)}
        guestList={tabData.guests ?? null}
      />
    </div>
  );
}
