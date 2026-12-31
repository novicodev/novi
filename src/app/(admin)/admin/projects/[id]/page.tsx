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
import { readConversationUrl } from "@/lib/chatwoot/conversationUrl";
import { formatEventHeadline, nextOrderAction } from "@/lib/orders/orderHeader";
import { buildProjectPublicInvitationPath } from "@/lib/public-invitation-path";
import { ProjectWorkspaceTabs } from "./ProjectWorkspaceTabs";
import { readOrderCommercialAccess, readOrderEvent, readOrderProject } from "@/lib/orders/orderReads";
import type { InvitationConfig } from "@/lib/validation/invitation";
import { loadEventGuestList } from "@/lib/guests/eventGuestList";
import { getOrganizerAccountForProject } from "@/lib/actions/organizer-accounts";
import { getProjectAgreedTotal } from "@/lib/actions/project-agreed-total";
import { getProjectPaymentSummary, getProjectPayments } from "@/lib/payments/queries";
import { getWompiPanel } from "@/lib/actions/payment-links";

import { activationProgress } from "@/lib/payments/activationProgress";
import { readPaymentConfiguration, type PaymentConfiguration } from "@/lib/payments/paymentConfiguration";

export const dynamic = "force-dynamic";

interface Params { id: string; }

export default async function ProjectWorkspacePage({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<{ tab?: string | string[] }> }) {
  const { id } = await params;
  const tab = parseOrderTab((await searchParams).tab);
  // Only Diseño needs the full draft and published documents.
  const documents = tab === "diseno";
  const result = await getProjectWorkspace(id, { documents, brief: tab === "datos" || tab === "diseno" });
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
    wompi: getWompiPanel,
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

  // Same rows the workspace and the tab loaders read: no further queries here.
  const [{ data: projRow }, { data: evRow }] = await Promise.all([readOrderProject(project.id), readOrderEvent(project.id, documents)]);
  if (projRow) {
    legacyEvent = projRow.project_mode !== "shared-runtime";
    customerName = projRow.customers?.name ?? null;
    packageName = projRow.packages?.name ?? null;
    templateName = projRow.templates?.name ?? projRow.templates?.definition_ref ?? null;
  }
  const cfg = evRow?.invitation_config ?? evRow?.draft_config;
  if (cfg && typeof cfg === "object") derivedConfig = cfg as InvitationConfig;
  xvGifts = (evRow?.form_answers as { xvGifts?: string } | null | undefined)?.xvGifts ?? null;

  try {
    if (!projRow) throw new Error("Project evidence unavailable");
    const commercial = await readOrderCommercialAccess(project.id);
    effectiveCapabilities = commercial.onboardingCapabilities;
    const order = projRow.orders;
    orderForStatus = projRow.order_id ? (order ? { status: order.status } : undefined) : null;
    const snapshot = order?.commercial_snapshot;
    const delivery = DeliverySchema.safeParse(snapshot?.delivery);
    if (delivery.success) {
      deliveryLabel = delivery.data.destination === "astro" ? "Astro" : "Novi";
      const variant = snapshot?.variant?.id;
      deliveryDetail = typeof variant === "string" ? `Variante confirmada: ${variant}`
        : snapshot?.variant === null ? "Sin variante acordada" : "Variante por confirmar";
      if (delivery.data.destination === "novi") deliveryDetail = `${deliveryDetail ?? ""} · Release: ${delivery.data.release.implementationKey}@${delivery.data.release.version}`;
      else deliveryEvidence = delivery.data.availabilityEvidence ?? null;
    }
    paymentConfiguration = readPaymentConfiguration(snapshot, order?.deposit_amount);
    commercialSelection = { total: order?.total, deposit: order?.deposit_amount, confirmedAddons: order?.confirmed_addons, orderUpdatedAt: order?.updated_at, production: commercial.production || (!onboarding && projRow.project_mode === "shared-runtime"), catalogDesignId: commercial.catalogDesignId };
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
  const conversationUrl = await readConversationUrl(project.id);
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
        conversationUrl={conversationUrl}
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
        wompi={tabData.wompi?.success ? tabData.wompi.data : null}
        wompiError={errorOf(tabData.wompi)}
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
