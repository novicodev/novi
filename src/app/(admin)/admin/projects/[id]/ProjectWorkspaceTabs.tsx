"use client";

import { publishBalanceNotice } from "@/lib/payments/publishBalanceNotice";
import type { PaymentConfiguration } from "@/lib/payments/paymentConfiguration";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AssetSection } from "./AssetSection";
import { InternalGrantsForm } from "./InternalGrantsForm";
import { OnboardingAccessSection } from "./OnboardingAccessSection";
import { formatRelative } from "@/lib/human-time";
import { ClientInformation } from "./ClientInformation";
import type { ProjectOnboardingAccessRow } from "@/lib/actions/project-onboarding-admin";
import type { InvitationConfig } from "@/lib/validation/invitation";
import { divergedBannerMessage, type WorkspaceIndicators } from "@/lib/project-workspace/indicators";
import { ActivationProgressCard } from "./ActivationProgressCard";
import type { ActivationEvidence } from "@/lib/payments/activationProgress";
import { OrganizerAccessSection } from "./OrganizerAccessSection";
import type { OrganizerAccountRow } from "@/lib/actions/organizer-accounts";
import { CopyButton } from "@/components/ui/copy-button";
import { buildProjectPublicInvitationPath } from "@/lib/public-invitation-path";
import { ProductionSettings } from "./ProductionSettings";
import { RuntimeActions } from "./RuntimeActions";
import { SendToReviewButton } from "./SendToReviewButton";
import { DesignPanel } from "./DesignPanel";
import { PaymentSection } from "./PaymentSection";
import { ProjectEventCorrection } from "@/app/(admin)/admin/events/[id]/edit/ProjectEventCorrection";
import type { ProjectEventCorrectionProps } from "@/app/(admin)/admin/events/[id]/edit/projectEventCorrectionProps";
import type { ProjectPayment, ProjectPaymentSummary } from "@/lib/payments/types";
import type { ProjectAssetRow } from "@/lib/actions/project-assets";
import type { ActionResult } from "@/lib/actions/events";
import type { AnswerSummarySection } from "@/lib/onboarding/answer-summary";
import { GuestManager } from "@/components/guests/GuestManager";
import type { EventGuestList } from "@/lib/guests/eventGuestList";
import { ORDER_TABS, orderTabHref, type OrderTab } from "@/lib/orders/orderTabs";

const money = (value: number | null | undefined) =>
  value == null ? "Por definir" : new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(value);

type Brief = { revision: number; title: string | null; summary: string | null; content: Record<string, unknown>; updated_at: string };

/**
 * Tabs of the order page (#375). Each tab is a link to `?tab=`; the server
 * loads only the open tab's data, so the per-tab props are optional and only
 * the open tab's are set.
 */
export function ProjectWorkspaceTabs({
  tab,
  project,
  event,
  brief,
  indicators,
  customerName,
  packageName,
  templateName,
  derivedConfig,
  delivery,
  commercialError,
  commercialSelection,
  effectiveCapabilities,
  xvGifts,
  simpleProduction = false,
  legacyEvent = false,
  activationEvidence = null,
  activationError = null,
  onboarding = null,
  onboardingError = null,
  agreedTotal = null,
  paymentSummary = null,
  paymentSummaryError = null,
  paymentConfiguration = null,
  paymentHistory = null,
  paymentHistoryError = null,
  clientInformation,
  assets = [],
  assetsError = null,
  correction = null,
  correctionError = null,
  organizerAccount = null,
  organizerError = null,
  guestList = null,
}: {
  tab: OrderTab;
  project: { id: string; slug: string; status: string };
  event: {
    id: string;
    slug: string;
    name: string;
    status: string;
    hasPublishedRuntime: boolean;
    hasRuntimeDraft: boolean;
    runtimeRelease: { implementationKey: string; version: number } | null;
    runtimeRevision: number;
    runtimeDraftStale: boolean;
    runtimeLifecycle: import("@/invitations/runtime/lifecycle").RuntimeLifecycleState;
  } | null;
  brief: Brief | null;
  indicators: WorkspaceIndicators;
  customerName: string | null;
  packageName: string | null;
  templateName: string | null;
  derivedConfig: InvitationConfig | null;
  delivery: { label: string; detail: string | null; evidence: string | null };
  commercialError: string | null;
  commercialSelection?: { production: boolean; catalogDesignId: string | null; orderUpdatedAt?: string; total?: number | null; deposit?: number | null; confirmedAddons?: string[] | null };
  effectiveCapabilities: string[];
  xvGifts: string | null;
  /** NOVI_SIMPLE_PRODUCTION is on and this project uses the pilot design (#367). */
  simpleProduction?: boolean;
  /** `project_mode` is not `shared-runtime`: the event is edited at /admin/events/[id]/edit. */
  legacyEvent?: boolean;
  activationEvidence?: ActivationEvidence | null;
  activationError?: string | null;
  onboarding?: ProjectOnboardingAccessRow | null;
  onboardingError?: string | null;
  agreedTotal?: number | null;
  paymentSummary?: ProjectPaymentSummary | null;
  paymentSummaryError?: string | null;
  paymentConfiguration?: PaymentConfiguration | null;
  paymentHistory?: ProjectPayment[] | null;
  paymentHistoryError?: string | null;
  clientInformation?: ActionResult<AnswerSummarySection[] | null>;
  assets?: ProjectAssetRow[];
  assetsError?: string | null;
  correction?: ProjectEventCorrectionProps | null;
  correctionError?: string | null;
  organizerAccount?: OrganizerAccountRow | null;
  organizerError?: string | null;
  guestList?: ActionResult<EventGuestList> | null;
}) {
  const router = useRouter();
  const [productionBlocked, setProductionBlocked] = useState(true);
  const openAccess = () => router.push(orderTabHref(project.id, "datos", "formulario-privado"));
  const activationCard = (
    <ActivationProgressCard
      evidence={activationEvidence}
      summary={paymentSummary}
      error={activationError || paymentSummaryError || onboardingError}
      hasAccess={!!onboarding}
      onPayments={() => router.push(orderTabHref(project.id, "pagos"))}
      onAccess={openAccess}
    />
  );

  const balanceNotice = publishBalanceNotice(paymentSummary);
  const bannerMessage = divergedBannerMessage(indicators);

  // Links such as "Gestionar formulario" open another tab with an anchor; move
  // focus there so keyboard users land on the section they asked for.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.focus();
  }, [tab]);

  // Read the browser origin after hydration. Rendering it conditionally during
  // SSR made CopyButton appear only on the client and caused a hydration
  // mismatch in the project workspace.
  const siteOrigin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const publicPath = buildProjectPublicInvitationPath(project.slug);
  const publicUrl = `${siteOrigin}${publicPath}`;
  const guestManagement = effectiveCapabilities.includes("guestManagement");
  const liveAssets = assets.filter((asset) => !asset.recovery_state);
  const content = (brief?.content ?? {}) as Record<string, unknown>;

  return (
    <div className="space-y-6">
      <nav aria-label="Secciones del pedido" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {ORDER_TABS.map(({ id, label }) => (
          <Link
            key={id}
            href={orderTabHref(project.id, id)}
            aria-current={tab === id ? "page" : undefined}
            className={
              tab === id
                ? "rounded-full bg-zinc-900 px-4 py-2 text-center text-sm font-medium text-white dark:bg-white dark:text-zinc-900"
                : "rounded-full bg-zinc-100 px-4 py-2 text-center text-sm font-medium text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
            }
          >
            {label}
          </Link>
        ))}
      </nav>

      {tab === "resumen" && (
        <div className="space-y-4">
          {activationCard}
          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Ficha</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-zinc-500">Cliente</dt><dd className="font-medium">{customerName ?? "—"}</dd></div>
              <div><dt className="text-xs text-zinc-500">Plantilla</dt><dd className="font-medium">{templateName ?? "—"}</dd></div>
              <div><dt className="text-xs text-zinc-500">Total acordado</dt><dd className="font-medium">{money(agreedTotal)}</dd></div>
              <div><dt className="text-xs text-zinc-500">Saldo</dt><dd className="font-medium">{paymentSummary ? money(paymentSummary.balance) : "Por confirmar"}</dd></div>
              <div><dt className="text-xs text-zinc-500">Paquete</dt><dd className="font-medium">{packageName ?? "—"}</dd></div>
              <div><dt className="text-xs text-zinc-500">Slug</dt><dd className="break-all font-mono text-xs">/{project.slug}</dd></div>
            </dl>
            {effectiveCapabilities.includes("giftRegistry") ? <div className="mt-4 rounded-lg border bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60"><p className="font-medium">Mesa de regalos Novi</p><p className="mt-1 text-zinc-500">{xvGifts === "novi_registry" ? "Solicitada" : "Disponible"}</p></div> : null}
            <div className="mt-4 rounded-lg border bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Enlaces</p>
              <div className="mt-2 space-y-2 text-xs">
                {event?.status === "published" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={publicUrl} target="_blank" rel="noreferrer" className="font-medium underline">Invitación publicada</a>
                    {siteOrigin ? <CopyButton value={publicUrl} label="Copiar enlace" /> : null}
                  </div>
                ) : (
                  <p className="text-zinc-500">El enlace público aparecerá cuando la invitación esté publicada.</p>
                )}
                {event?.hasRuntimeDraft ? (
                  <a href={`/admin/projects/${project.id}/runtime-preview`} target="_blank" rel="noreferrer" className="block font-medium underline">Vista previa del borrador</a>
                ) : null}
                <Link href={orderTabHref(project.id, "datos", "formulario-privado")} className="block font-medium underline">Formulario privado del cliente</Link>
                {event && guestManagement ? <Link href={orderTabHref(project.id, "invitados")} className="block font-medium underline">Gestionar invitados</Link> : null}
              </div>
            </div>
            {bannerMessage && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                {bannerMessage}
              </div>
            )}
            <details className="mt-4 text-xs">
              <summary className="cursor-pointer text-zinc-500">Destino de entrega: {delivery.label}</summary>
              <div className="mt-2 space-y-1">
                {delivery.detail && <p>{delivery.detail}</p>}
                {delivery.evidence && <p className="whitespace-pre-wrap">Disponibilidad Astro confirmada: {delivery.evidence}</p>}
              </div>
            </details>
          </section>
        </div>
      )}

      {tab === "datos" && (
        <div className="space-y-4">
          {clientInformation && <ClientInformation information={clientInformation} correctionHref={correction ? "#correccion" : undefined} />}

          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Fotos y archivos</h2>
            <p className="mt-1 text-xs text-zinc-500">Imágenes y PDFs, agrupados por tipo, con su consentimiento de uso.</p>
            <div className="mt-4">
              <AssetSection projectId={project.id} initialAssets={assets} loadError={assetsError} />
            </div>
          </section>

          {activationCard}

          <section id="formulario-privado" tabIndex={-1} className="scroll-mt-40 rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Formulario privado del cliente</h2>
            <p className="mt-1 text-xs text-zinc-500">Enlace privado para que el cliente complete su información.</p>
            <div id="activacion" className="scroll-mt-6">
              <OnboardingAccessSection projectId={project.id} initial={onboarding} commercialSelection={commercialSelection} evidence={activationEvidence} loadError={onboardingError || activationError || paymentSummaryError} />
            </div>
          </section>

          {(correction || correctionError) && (
            <section id="correccion" tabIndex={-1} className="scroll-mt-40 rounded-xl bg-card p-5 ring-1 ring-foreground/10">
              <h2 className="text-sm font-semibold">Corregir respuestas</h2>
              {correctionError ? (
                <p role="alert" className="mt-2 text-sm text-red-600">{correctionError}. Recarga antes de corregir.</p>
              ) : correction ? (
                <div className="mt-3"><ProjectEventCorrection {...correction} /></div>
              ) : null}
            </section>
          )}

          {brief && (
            <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
              <h2 className="text-sm font-semibold">Brief visual</h2>
              <BriefReadOnly brief={brief} />
            </section>
          )}
        </div>
      )}

      {tab === "diseno" && (
        <div className="space-y-4">
          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Ficha para diseño</h2>
            <div className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
              <div><p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Datos confirmados</p><p className="mt-1">{derivedConfig ? [derivedConfig.event?.protagonists, derivedConfig.event?.date, derivedConfig.location?.name].filter(Boolean).join(" · ") || "Por confirmar" : "Por confirmar"}</p></div>
              <div><p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Dirección creativa</p><p className="mt-1">{[content.sensations, content.inspiration, content.referenceNotes].flat().filter((value) => typeof value === "string" && value.trim()).join(" · ") || brief?.summary || "Por confirmar"}</p></div>
              <div><p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Archivos autorizados</p><p className="mt-1">{assets.filter((asset) => !asset.recovery_state && asset.purpose === "invitation" && asset.usage_consent_at).map((asset) => asset.filename).join(", ") || "Ninguno"}</p></div>
              <div><p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Referencias y pendientes</p><p className="mt-1">{assets.filter((asset) => asset.recovery_state || asset.purpose !== "invitation" || !asset.usage_consent_at).map((asset) => asset.filename).join(", ") || "Sin archivos pendientes"}</p></div>
            </div>
            {assetsError && <p role="alert" className="mt-3 text-sm text-red-600">No pudimos cargar los archivos: {assetsError}</p>}
          </section>
          {event ? (
            <section id="produccion" tabIndex={-1} className="scroll-mt-40 rounded-xl bg-card p-5 ring-1 ring-foreground/10">
              <h2 className="text-sm font-semibold">Producción de invitación</h2>
              <p className="mt-1 text-xs text-zinc-500">{simpleProduction ? "Guarda los ajustes y el borrador, revisa la vista previa y publica esa misma versión." : "Genera una configuración privada, permite revisarla y exige aprobación explícita antes de publicar exactamente esa versión."}</p>
              {commercialError && <p role="alert" className="mt-2 text-sm text-red-600">{commercialError}</p>}
              {balanceNotice && <p role="status" className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">{balanceNotice}</p>}
              {simpleProduction ? (
                <DesignPanel projectId={project.id} projectStatus={project.status} assets={liveAssets} capabilities={effectiveCapabilities} draft={event.runtimeRelease ? {
                  revision: event.runtimeRevision,
                  release: `${event.runtimeRelease.implementationKey}@${event.runtimeRelease.version}`,
                  stale: event.runtimeDraftStale,
                  published: event.status === "published",
                } : null} />
              ) : (
                <>
                  <ProductionSettings projectId={project.id} assets={liveAssets} capabilities={effectiveCapabilities} onAvailabilityChange={setProductionBlocked} />
                  <RuntimeActions
                    productionBlocked={productionBlocked}
                    projectId={project.id}
                    publicSlug={project.slug}
                    hasRuntimeDraft={event.hasRuntimeDraft}
                    hasPublishedRuntime={event.hasPublishedRuntime}
                    isEventPublished={event.status === "published"}
                    lifecycle={event.runtimeLifecycle}
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <SendToReviewButton projectId={project.id} projectStatus={project.status} />
                    {legacyEvent ? <Link href={`/admin/events/${event.id}/edit`} className="rounded-md border px-3 py-1.5 text-xs font-medium">Abrir editor del evento</Link> : null}
                  </div>
                </>
              )}
            </section>
          ) : (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-zinc-500 dark:border-zinc-800">Este pedido todavía no tiene evento.</p>
          )}
        </div>
      )}

      {tab === "pagos" && (
        <div className="space-y-4">
          {activationCard}
          <PaymentSection
            projectId={project.id}
            agreedTotal={agreedTotal}
            paymentConfiguration={paymentConfiguration}
            summary={paymentSummary}
            summaryError={paymentSummaryError}
            paymentHistory={paymentHistory}
            paymentHistoryError={paymentHistoryError}
          />
          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Permisos internos</h2>
            <InternalGrantsForm projectId={project.id} capabilities={effectiveCapabilities} />
          </section>
        </div>
      )}

      {tab === "invitados" && (
        <div className="space-y-4">
          {(activationEvidence?.guestAllowed || activationEvidence?.confirmedAddons?.includes("novi-rsvp") || guestManagement || organizerAccount || organizerError || activationError) && (
            <OrganizerAccessSection projectId={project.id} slug={project.slug} initial={organizerAccount} evidence={activationEvidence} effective={guestManagement} loadError={organizerError || activationError} onActivation={openAccess} />
          )}
          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Invitados</h2>
            {guestManagement && event ? (
              <div className="mt-4">
                <GuestManager eventId={event.id} list={guestList ?? { success: false, error: "No se pudo leer la lista" }} />
              </div>
            ) : guestManagement ? (
              <p className="mt-2 text-sm text-zinc-500">Este pedido aún no tiene evento: los invitados aparecerán cuando se cree.</p>
            ) : (
              <p className="mt-2 text-sm text-zinc-500">Este pedido no incluye gestión de invitados: el RSVP va por WhatsApp.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** Historical brief, read-only: the catalog flow no longer asks for one (#375). */
function BriefReadOnly({ brief }: { brief: Brief }) {
  const content = brief.content ?? {};
  const visualPreferences = stringList(content.visualPreferences);
  const palette = stringList(content.palette);
  const typography = typeof content.typography === "string" ? content.typography : null;
  const references = stringList(content.references);
  const desiredElements = stringList(content.desiredElements);
  const avoidElements = stringList(content.avoidElements);
  const freeStyle = typeof content.freeStyle === "string" ? content.freeStyle : null;
  return (
    <div className="mt-3 space-y-3">
      <dl className="grid gap-3 text-sm">
        <div><dt className="text-xs text-zinc-500">Título</dt><dd className="font-medium">{brief.title ?? "—"}</dd></div>
        <div><dt className="text-xs text-zinc-500">Resumen</dt><dd>{brief.summary ?? "—"}</dd></div>
      </dl>
      {visualPreferences.length > 0 && <div><p className="text-xs font-medium text-zinc-500">Preferencias visuales</p><div className="mt-1 flex flex-wrap gap-1.5">{visualPreferences.map((v) => <span key={v} className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs dark:bg-zinc-800">{v}</span>)}</div></div>}
      {palette.length > 0 && <div><p className="text-xs font-medium text-zinc-500">Paleta</p><div className="mt-1 flex flex-wrap gap-1.5">{palette.map((c) => <span key={c} className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs dark:border-zinc-700"><span className="h-3 w-3 rounded-full border" style={{ background: c.startsWith("#") ? c : "#ddd" }} />{c}</span>)}</div></div>}
      {typography && <div><p className="text-xs font-medium text-zinc-500">Tipografía</p><p className="text-sm">{typography}</p></div>}
      {references.length > 0 && <div><p className="text-xs font-medium text-zinc-500">Referencias</p><ul className="mt-1 space-y-1">{references.map((u) => <li key={u}><a href={u} target="_blank" rel="noreferrer" className="break-all text-xs text-blue-600 underline">{u}</a></li>)}</ul></div>}
      {desiredElements.length > 0 && <div><p className="text-xs font-medium text-zinc-500">Elementos deseados</p><div className="mt-1 flex flex-wrap gap-1.5">{desiredElements.map((e) => <span key={e} className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300">{e}</span>)}</div></div>}
      {avoidElements.length > 0 && <div><p className="text-xs font-medium text-zinc-500">Evitar</p><div className="mt-1 flex flex-wrap gap-1.5">{avoidElements.map((e) => <span key={e} className="rounded-full bg-red-50 px-2.5 py-1 text-xs text-red-700 dark:bg-red-900/20 dark:text-red-300">{e}</span>)}</div></div>}
      {freeStyle && <div><p className="text-xs font-medium text-zinc-500">Estilo libre</p><p className="whitespace-pre-wrap text-sm">{freeStyle}</p></div>}
      <p className="text-xs text-zinc-400">Revisión #{brief.revision} · {formatRelative(brief.updated_at)}</p>
    </div>
  );
}
