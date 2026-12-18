"use client";

import type { PaymentConfiguration } from "@/lib/payments/paymentConfiguration";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { User, Users, Settings } from "lucide-react";
import { ProjectStatusForm } from "./ProjectStatusForm";
import { BriefEditForm } from "./BriefEditForm";
import { TaskSection } from "./TaskSection";
import { AssetSection } from "./AssetSection";
import { ImplementationSection } from "./ImplementationSection";
import { InternalGrantsForm } from "./InternalGrantsForm";
import { OnboardingAccessSection } from "./OnboardingAccessSection";
import { formatRelative, formatDateEsCO } from "@/lib/human-time";
import { ClientInformation } from "./ClientInformation";
import type { ProjectOnboardingAccessRow } from "@/lib/actions/project-onboarding-admin";
import type { InvitationConfig } from "@/lib/validation/invitation";
import { PROJECT_STATUSES, PROJECT_STATUS_LABELS } from "@/lib/project-workspace/lifecycle";
import { divergedBannerMessage, type WorkspaceIndicators } from "@/lib/project-workspace/indicators";
import { ActivationProgressCard } from "./ActivationProgressCard";
import type { ActivationEvidence } from "@/lib/payments/activationProgress";
import { OrganizerAccessSection } from "./OrganizerAccessSection";
import type { OrganizerAccountRow } from "@/lib/actions/organizer-accounts";
import { CopyButton } from "@/components/ui/copy-button";
import { buildProjectPublicInvitationPath } from "@/lib/public-invitation-path";
import { ProductionSettings } from "./ProductionSettings";
import { RuntimeActions } from "./RuntimeActions";
import { DesignPanel } from "./DesignPanel";
import { PaymentSection } from "./PaymentSection";
import type { ProjectPaymentSummary } from "@/lib/payments/types";

type Tab = "resumen" | "contenido" | "pagos" | "tareas" | "archivos";

type ActivityItem = {
  id: string;
  event_type: string;
  occurred_at: string;
  metadata: Record<string, unknown>;
  actor_kind?: string | null;
  actor_user_id?: string | null;
};

function humanEventType(t: string): string {
  const map: Record<string, string> = {
    project_created_from_request: "Proyecto creado desde solicitud",
    project_created_directly: "Proyecto creado directamente",
    project_created: "Proyecto creado",
    project_status_changed: "Estado del proyecto actualizado",
    client_onboarding_completed: "Cliente completó onboarding",
    task_created: "Tarea creada",
    task_updated: "Tarea actualizada",
    task_deleted: "Tarea eliminada",
    brief_updated: "Brief actualizado",
    brief_created: "Brief creado",
  };
  return map[t] ?? t.replace(/_/g, " ");
}

function humanActivityMessage(item: ActivityItem): string {
  const m = item.metadata as Record<string, unknown>;
  switch (item.event_type) {
    case "project_created_from_request":
      return "Proyecto creado desde una solicitud del cliente";
    case "project_created_directly":
      return m.reason ? `Proyecto creado directamente — motivo: ${String(m.reason).slice(0, 80)}` : "Proyecto creado directamente por el equipo";
    case "project_created":
      return m.slug ? `Proyecto creado · /${String(m.slug)}` : "Proyecto creado";
    case "project_status_changed": {
      const from = (m.from as string) ?? "—";
      const to = (m.to as string) ?? "—";
      const fromLabel = (PROJECT_STATUS_LABELS as Record<string, string>)[from] ?? from;
      const toLabel = (PROJECT_STATUS_LABELS as Record<string, string>)[to] ?? to;
      return `Estado: ${fromLabel} → ${toLabel}`;
    }
    case "client_onboarding_completed":
      return "Cliente completó el onboarding y el proyecto pasó a listo";
    case "task_created":
      return m.title ? `Tarea creada: “${String(m.title).slice(0, 80)}”` : "Tarea creada";
    case "task_updated": {
      const parts: string[] = [];
      if (m.status) parts.push(`estado → ${String(m.status)}`);
      if (m.assignee_from !== undefined || m.assignee_to !== undefined) parts.push("responsable reasignado");
      if (parts.length === 0) return "Tarea actualizada";
      return `Tarea actualizada · ${parts.join(" · ")}`;
    }
    case "task_deleted":
      return "Tarea eliminada";
    case "brief_updated":
      return m.title ? `Brief actualizado: “${String(m.title).slice(0, 60)}”` : "Brief actualizado";
    case "brief_created":
      return "Brief creado";
    default: {
      const keys = Object.keys(m);
      if (keys.length === 0) return humanEventType(item.event_type);
      // compact summary for unknown types
      const hint = keys
        .slice(0, 2)
        .map((k) => `${k}: ${String(m[k]).slice(0, 30)}`)
        .join(" · ");
      return `${humanEventType(item.event_type)} · ${hint}`;
    }
  }
}

function actorIcon(kind?: string | null) {
  const cls = "h-4 w-4 text-zinc-500 dark:text-zinc-400";
  if (kind === "client") return <User className={cls} aria-hidden />;
  if (kind === "admin") return <Users className={cls} aria-hidden />;
  if (kind === "system") return <Settings className={cls} aria-hidden />;
  if (kind === "legacy") return <Settings className={cls} aria-hidden />;
  return <span className="text-[11px] text-zinc-500 dark:text-zinc-400">•</span>;
}

function actorLabel(kind?: string | null): string {
  if (kind === "client") return "Cliente";
  if (kind === "admin") return "Equipo";
  if (kind === "system") return "Sistema";
  if (kind === "legacy") return "Sistema";
  return "—";
}

function ActivityTimeline({ activity }: { activity: ActivityItem[] }) {
  const [filter, setFilter] = useState<"all" | "client" | "admin" | "system">("all");
  const [visible, setVisible] = useState(10);

  const filtered = useMemo(() => {
    if (filter === "all") return activity;
    if (filter === "client") return activity.filter((a) => a.actor_kind === "client");
    if (filter === "admin") return activity.filter((a) => a.actor_kind === "admin");
    return activity.filter((a) => a.actor_kind === "system" || a.actor_kind === "legacy");
  }, [activity, filter]);

  const slice = filtered.slice(0, visible);
  const canMore = visible < filtered.length;

  const tabBtn = (k: typeof filter, label: string) => (
    <button
      onClick={() => {
        setFilter(k);
        setVisible(10);
      }}
      className={
        filter === k
          ? "rounded-full bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-white dark:text-zinc-900"
          : "rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
      }
    >
      {label}
    </button>
  );

  if (activity.length === 0) {
    return <p className="mt-3 text-sm text-zinc-500">Sin actividad aún.</p>;
  }

  return (
    <div>
      <div className="mt-3 flex flex-wrap gap-2">
        {tabBtn("all", "Todas")}
        {tabBtn("client", "Cliente")}
        {tabBtn("admin", "Equipo")}
        {tabBtn("system", "Sistema")}
      </div>
      {filtered.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed p-6 text-center text-sm text-zinc-500 dark:border-zinc-800">
          Sin actividad para este filtro.
        </p>
      ) : (
        <div className="relative mt-4">
          {/* vertical line */}
          <div className="absolute bottom-0 left-[15px] top-2 w-px bg-zinc-200 dark:bg-zinc-800" aria-hidden />
          <ul className="space-y-3">
            {slice.map((a) => (
              <li key={a.id} className="relative flex gap-3">
                <div
                  className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-zinc-100 border-zinc-200 text-xs shadow-sm dark:bg-zinc-800 dark:border-zinc-700"
                  title={actorLabel(a.actor_kind)}
                >
                  {actorIcon(a.actor_kind)}
                </div>
                <div className="min-w-0 flex-1 rounded-xl border bg-white p-3 shadow-sm dark:bg-zinc-900 dark:border-zinc-800">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-xs font-semibold">{humanEventType(a.event_type)}</p>
                    <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      {actorLabel(a.actor_kind)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-snug text-zinc-700 dark:text-zinc-300">{humanActivityMessage(a)}</p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                    <span>{formatRelative(a.occurred_at)}</span>
                    <span className="hidden sm:inline">·</span>
                    <span className="hidden sm:inline">{formatDateEsCO(a.occurred_at)}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {canMore && (
        <button
          onClick={() => setVisible((v) => v + 10)}
          className="mt-4 w-full rounded-xl border bg-white px-4 py-2.5 text-sm font-medium hover:bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-800 dark:hover:bg-zinc-800"
        >
          Ver más ({filtered.length - visible} restantes)
        </button>
      )}
      <p className="mt-3 text-xs text-zinc-500">
        Mostrando {Math.min(visible, filtered.length)} de {filtered.length} · {activity.length} totales
      </p>
    </div>
  );
}

const VISIBLE_STATUSES = ["draft", "ready", "in_progress", "review", "approved"] as const;

export function ProjectWorkspaceTabs({
  initialTab = "resumen",
  project,
  event,
  brief,
  indicators,
  targets,
  onboarding,
  activationEvidence, activationError, onboardingError, organizerError,
  commercialSelection,
  paymentConfiguration,
  activity,
  assets,
  assetsError,
  clientInformation,
  tasks,
  implementations,
  assignees,
  // enriched
  customerName,
  packageName,
  agreedTotal,
  paymentSummary,
  paymentSummaryError,
  paymentHistory,
  paymentHistoryError,
  templateName,
  derivedConfig,
  organizerAccount,
  effectiveCapabilities,
  xvGifts,
  simpleProduction = false,
}: {
  initialTab?: "resumen" | "pagos";
  project: { id: string; slug: string; status: string };
  event: {
    id: string;
    slug: string;
    name: string;
    status: string;
    hasPublishedRuntime: boolean;
    hasRuntimeDraft: boolean;
    runtimeRelease: { implementationKey: string; version: number } | null;
    runtimeLifecycle: import("@/invitations/runtime/lifecycle").RuntimeLifecycleState;
  } | null;
  brief: { revision: number; title: string | null; summary: string | null; content: Record<string, unknown>; updated_at: string } | null;
  indicators: WorkspaceIndicators;
  targets: string[];
  activationEvidence: ActivationEvidence | null;
  activationError: string | null;
  onboardingError: string | null;
  organizerError: string | null;
  onboarding: ProjectOnboardingAccessRow | null;
  paymentConfiguration?: PaymentConfiguration | null;
  commercialSelection?: { production: boolean; catalogDesignId: string | null; orderUpdatedAt?: string; total?: number | null; deposit?: number | null; confirmedAddons?: string[] | null };
  activity: ActivityItem[];
  assets: import("@/lib/actions/project-assets").ProjectAssetRow[];
  assetsError: string | null;
  clientInformation: import("@/lib/actions/events").ActionResult<import("@/lib/onboarding/answer-summary").AnswerSummarySection[] | null>;
  tasks: unknown[];
  implementations: unknown[];
  assignees: string[];
  customerName: string | null;
  packageName: string | null;
  agreedTotal: number | null;
  paymentSummary: ProjectPaymentSummary | null;
  paymentSummaryError: string | null;
  paymentHistory: import("@/lib/payments/types").ProjectPayment[] | null;
  paymentHistoryError: string | null;
  templateName: string | null;
  derivedConfig: InvitationConfig | null;
  organizerAccount: OrganizerAccountRow | null;
  effectiveCapabilities: string[];
  xvGifts: string | null;
  /** NOVI_SIMPLE_PRODUCTION is on and this project uses the pilot design (#367). */
  simpleProduction?: boolean;
}) {
  const [productionBlocked, setProductionBlocked] = useState(true);
  const [tab, setTab] = useState<Tab>(initialTab);

  const openAccess = () => { setTab("resumen"); requestAnimationFrame(() => document.getElementById("formulario-privado")?.focus()); };
  const activationCard = <ActivationProgressCard evidence={activationEvidence} summary={paymentSummary} error={activationError || paymentSummaryError || onboardingError} hasAccess={!!onboarding} onPayments={() => setTab("pagos")} onAccess={openAccess} />;

  const timeline = useMemo(() => {
    const createdAt = activity.find((a) => a.event_type.includes("project_created"))?.occurred_at ?? null;
    // Directly-created projects use `project_created`; request conversions use
    // the more specific event names. All of them mean the project exists.
    const hasCreated = !!createdAt;
    const onboardingCompleted = activity.find((a) => a.event_type === "client_onboarding_completed")?.occurred_at ?? onboarding?.completed_at ?? null;
    const approved = activity.find((a) => a.event_type === "project_status_changed" && (a.metadata as { to?: string })?.to === "approved")?.occurred_at ?? (project.status === "approved" ? new Date().toISOString() : null);
    const datosCompletos = PROJECT_STATUSES.indexOf(project.status as (typeof PROJECT_STATUSES)[number]) >= PROJECT_STATUSES.indexOf("ready");
    const recopilandoDone = !!onboardingCompleted || datosCompletos;
    return [
      { label: "Solicitud", done: hasCreated, at: createdAt },
      { label: "Convertido", done: !!createdAt, at: createdAt },
      { label: "Recopilando info", done: recopilandoDone, at: onboardingCompleted, active: onboarding?.status === "active", checkLabel: datosCompletos ? "✓ Brief recibido · listo para diseñar" : null } as { label: string; done: boolean; at: string | null; active?: boolean; checkLabel?: string | null },
      { label: "Aprobado", done: !!approved, at: approved },
    ];
  }, [activity, onboarding, project.status]);

  const statusIndex = PROJECT_STATUSES.indexOf(project.status as (typeof PROJECT_STATUSES)[number]);
  const bannerMessage = divergedBannerMessage(indicators);
  const datosCompletosForStepper = statusIndex >= PROJECT_STATUSES.indexOf("ready");


  // Read the browser origin after hydration. Rendering it conditionally during
  // SSR made CopyButton appear only on the client and caused a hydration
  // mismatch in the project workspace.
  const siteOrigin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const editorUrl = `${siteOrigin}/admin/events/${event?.id ?? ""}/edit`;
  const publicPath = buildProjectPublicInvitationPath(
    project.slug,
  );
  const publicUrl = `${siteOrigin}${publicPath}`;

  // brief derived chips
  const content = (brief?.content ?? {}) as Record<string, unknown>;
  const visualPreferences = Array.isArray(content.visualPreferences) ? content.visualPreferences as string[] : [];
  const palette = Array.isArray(content.palette) ? content.palette as string[] : [];
  const typography = (content.typography as string | undefined) ?? null;
  const references = Array.isArray(content.references) ? content.references as string[] : [];
  const desiredElements = Array.isArray(content.desiredElements) ? content.desiredElements as string[] : [];
  const avoidElements = Array.isArray(content.avoidElements) ? content.avoidElements as string[] : [];
  const freeStyle = (content.freeStyle as string | undefined) ?? null;

  const tareasLabel = `Tareas · ${tasks.length}`;
  const tabBtn = (k: Tab, label: string) => (
    <button
      onClick={() => setTab(k)}
      className={
        tab === k
          ? "rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-white dark:text-zinc-900"
          : "rounded-full bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
      }
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {tabBtn("resumen", "Resumen")}
        {tabBtn("contenido", "Contenido")}
        {tabBtn("pagos", "Pagos")}
        {tabBtn("tareas", tareasLabel)}
        {tabBtn("archivos", "Archivos & Actividad")}
      </div>

      {tab === "resumen" && (
        <div className="space-y-4">
          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Ficha para diseño</h2>
            <div className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
              <div><p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Datos confirmados</p><p className="mt-1">{derivedConfig ? [derivedConfig.event?.protagonists, derivedConfig.event?.date, derivedConfig.location?.name].filter(Boolean).join(" · ") || "Por confirmar" : "Por confirmar"}</p></div>
              <div><p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Dirección creativa</p><p className="mt-1">{[content.sensations, content.inspiration, content.referenceNotes].flat().filter((value) => typeof value === "string" && value.trim()).join(" · ") || brief?.summary || "Por confirmar"}</p></div>
              <div><p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Archivos autorizados</p><p className="mt-1">{assets.filter((asset) => !asset.recovery_state && asset.purpose === "invitation" && asset.usage_consent_at).map((asset) => asset.filename).join(", ") || "Ninguno"}</p></div>
              <div><p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Referencias y pendientes</p><p className="mt-1">{assets.filter((asset) => asset.recovery_state || asset.purpose !== "invitation" || !asset.usage_consent_at).map((asset) => asset.filename).join(", ") || "Sin archivos pendientes"}</p></div>
            </div>
          </section>
          {activationCard}
          {/* Ficha */}
          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Ficha</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-zinc-500">Cliente</dt><dd className="font-medium">{customerName ?? "—"}</dd></div>
              <div><dt className="text-xs text-zinc-500">Paquete</dt><dd className="font-medium">{packageName ?? "—"}</dd></div>
              <div><dt className="text-xs text-zinc-500">Precio acordado</dt><dd className="font-medium">{agreedTotal == null ? "Por definir" : new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(agreedTotal)}</dd></div>
              <div><dt className="text-xs text-zinc-500">Plantilla</dt><dd className="font-medium">{templateName ?? "—"}</dd></div>
              <div><dt className="text-xs text-zinc-500">Slug</dt><dd className="break-all font-mono text-xs">/{project.slug}</dd></div>
            </dl>
            {event && (
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-zinc-100 px-2 py-1 dark:bg-zinc-800">{indicators.project.label}</span>
                <span className="rounded-full bg-zinc-100 px-2 py-1 dark:bg-zinc-800">{indicators.event.label}</span>
              </div>
            )}
            {event ? (
              <div className="mt-4 rounded-lg border bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Producción de invitación</p>
                <p className="mt-1 text-xs text-zinc-500">{simpleProduction ? "Guarda los ajustes y el borrador, revisa la vista previa y publica esa misma versión." : "Genera una configuración privada, permite revisarla y exige aprobación explícita antes de publicar exactamente esa versión."}</p>
                {simpleProduction ? (
                  <DesignPanel projectId={project.id} assets={assets.filter((asset) => !asset.recovery_state)} capabilities={effectiveCapabilities} hasRuntimeDraft={event.hasRuntimeDraft} />
                ) : (
                  <>
                    <ProductionSettings projectId={project.id} assets={assets.filter((asset) => !asset.recovery_state)} capabilities={effectiveCapabilities} onAvailabilityChange={setProductionBlocked} />
                    <RuntimeActions
                      productionBlocked={productionBlocked}
                      projectId={project.id}
                      publicSlug={project.slug}
                      hasRuntimeDraft={event.hasRuntimeDraft}
                      hasPublishedRuntime={event.hasPublishedRuntime}
                      isEventPublished={event.status === "published"}
                      lifecycle={event.runtimeLifecycle}
                    />
                  </>
                )}
              </div>
            ) : null}
            {effectiveCapabilities.includes("giftRegistry") ? <div className="mt-4 rounded-lg border bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60"><p className="font-medium">Mesa de regalos Novi</p><p className="mt-1 text-zinc-500">{xvGifts === "novi_registry" ? "Solicitada" : "Disponible"}</p></div> : null}
            <p className="mt-2 text-xs text-zinc-500">{indicators.summary}</p>
            <div className="mt-4 rounded-lg border bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Enlaces</p>
              <div className="mt-2 space-y-2 text-xs">
                {event ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/events/${event.id}/edit`} className="font-medium underline">Boceto (editor)</Link>
                    {effectiveCapabilities.includes("guestManagement") ? <Link href={`/admin/events/${event.id}/guests`} className="font-medium underline">Gestionar invitados</Link> : null}
                    {siteOrigin ? <CopyButton value={editorUrl} label="Copiar enlace" /> : null}
                    <span className="text-zinc-500">Solo para el equipo</span>
                  </div>
                ) : null}
                {event?.status === "published" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={publicUrl} target="_blank" rel="noreferrer" className="font-medium underline">Invitación publicada</a>
                    {siteOrigin ? <CopyButton value={publicUrl} label="Copiar enlace" /> : null}
                  </div>
                ) : (
                  <p className="text-zinc-500">El enlace público aparecerá cuando la invitación esté publicada.</p>
                )}
              </div>
            </div>
            {bannerMessage && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                {bannerMessage}
              </div>
            )}
          </section>
          {(activationEvidence?.guestAllowed || activationEvidence?.confirmedAddons?.includes("novi-rsvp") || effectiveCapabilities.includes("guestManagement") || organizerAccount || organizerError || activationError) && <OrganizerAccessSection projectId={project.id} slug={project.slug} initial={organizerAccount} evidence={activationEvidence} effective={effectiveCapabilities.includes("guestManagement")} loadError={organizerError || activationError} onActivation={openAccess} />}

          {/* Timeline */}
          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Recorrido del proyecto</h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              Aquí puedes ver de dónde viene el proyecto y qué hitos ya completó. No es una lista de tareas: muestra el avance general desde la solicitud hasta la aprobación.
            </p>
            <div className="mt-4 flex items-start gap-0 overflow-x-auto pb-2">
              {timeline.map((step, i) => (
                <div key={step.label} className="flex flex-1 items-start">
                  <div className="flex flex-col items-center">
                    <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${step.done ? "bg-emerald-600 text-white" : step.active ? "bg-amber-500 text-white" : "bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"}`}>{step.done ? "✓" : i + 1}</div>
                    <p className="mt-1 text-center text-xs font-medium">{step.label}</p>
                    <p className="text-[11px] text-zinc-500 whitespace-nowrap">{step.at ? formatRelative(step.at) : "—"}</p>
                    {(step as { checkLabel?: string | null }).checkLabel && (
                      <p className="mt-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">{(step as { checkLabel?: string | null }).checkLabel}</p>
                    )}
                  </div>
                  {i < timeline.length - 1 && <div className={`mx-2 mt-4 h-0.5 flex-1 ${timeline[i + 1].done || (timeline[i+1] as { active?: boolean }).active ? "bg-emerald-500" : "bg-zinc-200 dark:bg-zinc-700"}`} />}
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-500">
              <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-600" />Completado</span>
              <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" />En curso</span>
              <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-zinc-300 dark:bg-zinc-700" />Pendiente</span>
            </div>
          </section>

          {/* Stepper estado */}
          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Estado del proyecto</h2>
            <p className="mt-1 text-xs text-zinc-500">Actualiza la fase del proyecto conforme avance el trabajo.</p>
            <div className="mt-4 flex items-center gap-1 overflow-x-auto pb-2">
              {VISIBLE_STATUSES.map((s, idx) => {
                let done = false;
                let current = false;
                if (statusIndex === -1) {
                  done = false;
                  current = false;
                } else {
                  const stepIndex = PROJECT_STATUSES.indexOf(s as (typeof PROJECT_STATUSES)[number]);
                  done = statusIndex > stepIndex;
                  current = statusIndex === stepIndex;
                }
                const subtext =
                  s === "draft"
                    ? datosCompletosForStepper
                      ? "✓ Datos completos"
                      : onboarding?.status === "active"
                        ? "Esperando datos del cliente"
                        : null
                    : null;
                return (
                  <div key={s} className="flex items-center">
                    <div className="flex flex-col items-center gap-1">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-full border text-xs font-semibold ${done ? "bg-emerald-600 text-white border-emerald-600" : current ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900" : "bg-white text-zinc-400 border-zinc-200 dark:bg-zinc-900 dark:border-zinc-700"}`}>{done ? "✓" : idx + 1}</div>
                      <span className={`text-[11px] ${current ? "font-semibold text-zinc-900 dark:text-white" : "text-zinc-500"}`}>{PROJECT_STATUS_LABELS[s as keyof typeof PROJECT_STATUS_LABELS]}</span>
                      {subtext && <span className="text-[10px] leading-none text-zinc-500 dark:text-zinc-400">{subtext}</span>}
                    </div>
                    {idx < VISIBLE_STATUSES.length - 1 && <div className={`mx-1 h-0.5 w-6 sm:w-10 ${done ? "bg-emerald-500" : "bg-zinc-200 dark:bg-zinc-700"}`} />}
                  </div>
                );
              })}
            </div>
            {targets.length > 0 ? (
              <div className="mt-4">
                <ProjectStatusForm projectId={project.id} targets={targets} currentLabel={indicators.project.label} />
              </div>
            ) : (
              <p className="mt-3 text-xs text-emerald-600">Proyecto en estado final.</p>
            )}
          </section>

          <section id="formulario-privado" tabIndex={-1} className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Formulario privado del cliente</h2>
            <p className="mt-1 text-xs text-zinc-500">Enlace privado para que el cliente complete su información.</p>
            <div id="activacion" className="scroll-mt-6">
              <OnboardingAccessSection projectId={project.id} initial={onboarding} commercialSelection={commercialSelection} evidence={activationEvidence} loadError={onboardingError || activationError || paymentSummaryError} />
            </div>
            <InternalGrantsForm projectId={project.id} capabilities={effectiveCapabilities} />
          </section>
        </div>
      )}

      {tab === "contenido" && (
        <div className="space-y-4">
          <ClientInformation information={clientInformation} eventId={event?.id} />

          {/* Brief */}
          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Brief visual</h2>
            {!brief ? (
              <div className="mt-3">
                <p className="text-sm text-zinc-500">Sin brief histórico registrado.{commercialSelection?.production ? " El flujo de catálogo no requiere un brief adicional." : ""}</p>
                {!commercialSelection?.production && <BriefEditForm projectId={project.id} brief={null} defaultTitle="" defaultSummary="" expectedRevision={0} />}

              </div>
            ) : (
              <BriefReadableWithEdit projectId={project.id} brief={brief} visualPreferences={visualPreferences} palette={palette} typography={typography} references={references} desiredElements={desiredElements} avoidElements={avoidElements} freeStyle={freeStyle} />
            )}
          </section>
        </div>
      )}

      {tab === "tareas" && (
        <div className="space-y-4">
          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Tareas</h2>
            <p className="mt-1 text-xs text-zinc-500">Checklist del proyecto — crea y marca tareas sin salir de esta pestaña.</p>
            <div className="mt-4">
              <TaskSection projectId={project.id} initialTasks={tasks as never[]} initialAssignees={assignees} />
            </div>
          </section>
        </div>
      )}

      {tab === "pagos" && (
        <div className="space-y-4">{activationCard}<PaymentSection
          projectId={project.id}
          agreedTotal={agreedTotal}
          paymentConfiguration={paymentConfiguration}
          summary={paymentSummary}
          summaryError={paymentSummaryError}
          paymentHistory={paymentHistory}
          paymentHistoryError={paymentHistoryError}
        /></div>
      )}

      {tab === "archivos" && (
        <div className="space-y-4">
          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Archivos</h2>
            <p className="mt-1 text-xs text-zinc-500">Imágenes y PDFs — agrupados por tipo, con vista previa grande.</p>
            <div className="mt-4">
              <AssetSection projectId={project.id} initialAssets={assets} loadError={assetsError} />
            </div>
          </section>

          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Actividad</h2>
            <p className="mt-1 text-xs text-zinc-500">Historial humano con filtros y línea de tiempo · usa fecha relativa</p>
            <ActivityTimeline activity={activity as ActivityItem[]} />
          </section>

          <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <h2 className="text-sm font-semibold">Implementación</h2>
            <div className="mt-3">
              <ImplementationSection projectId={project.id} initialImplementations={implementations as never[]} />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function BriefReadableWithEdit({ projectId, brief, visualPreferences, palette, typography, references, desiredElements, avoidElements, freeStyle }: { projectId: string; brief: { revision: number; title: string | null; summary: string | null; content: Record<string, unknown>; updated_at: string }; visualPreferences: string[]; palette: string[]; typography: string | null; references: string[]; desiredElements: string[]; avoidElements: string[]; freeStyle: string | null }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="mt-3 space-y-3">
      {!editing ? (
        <>
          <dl className="grid gap-3 text-sm">
            <div><dt className="text-xs text-zinc-500">Título</dt><dd className="font-medium">{brief.title ?? "—"}</dd></div>
            <div><dt className="text-xs text-zinc-500">Resumen</dt><dd>{brief.summary ?? "—"}</dd></div>
          </dl>
          {visualPreferences.length > 0 && <div><p className="text-xs font-medium text-zinc-500">Preferencias visuales</p><div className="mt-1 flex flex-wrap gap-1.5">{visualPreferences.map((v)=><span key={v} className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs dark:bg-zinc-800">{v}</span>)}</div></div>}
          {palette.length > 0 && <div><p className="text-xs font-medium text-zinc-500">Paleta</p><div className="mt-1 flex flex-wrap gap-1.5">{palette.map((c)=><span key={c} className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs dark:border-zinc-700"><span className="h-3 w-3 rounded-full border" style={{ background: c.startsWith("#") ? c : "#ddd" }} />{c}</span>)}</div></div>}
          {typography && <div><p className="text-xs font-medium text-zinc-500">Tipografía</p><p className="text-sm">{typography}</p></div>}
          {references.length>0 && <div><p className="text-xs font-medium text-zinc-500">Referencias</p><ul className="mt-1 space-y-1">{references.map((u)=><li key={u}><a href={u} target="_blank" rel="noreferrer" className="text-xs text-blue-600 underline break-all">{u}</a></li>)}</ul></div>}
          {desiredElements.length>0 && <div><p className="text-xs font-medium text-zinc-500">Elementos deseados</p><div className="mt-1 flex flex-wrap gap-1.5">{desiredElements.map((e)=><span key={e} className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300">{e}</span>)}</div></div>}
          {avoidElements.length>0 && <div><p className="text-xs font-medium text-zinc-500">Evitar</p><div className="mt-1 flex flex-wrap gap-1.5">{avoidElements.map((e)=><span key={e} className="rounded-full bg-red-50 px-2.5 py-1 text-xs text-red-700 dark:bg-red-900/20 dark:text-red-300">{e}</span>)}</div></div>}
          {freeStyle && <div><p className="text-xs font-medium text-zinc-500">Estilo libre</p><p className="text-sm whitespace-pre-wrap">{freeStyle}</p></div>}
          <p className="text-xs text-zinc-400">Revisión #{brief.revision} · {formatRelative(brief.updated_at)}</p>
          <button onClick={()=>setEditing(true)} className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900">Editar brief</button>
        </>
      ) : (
        <>
          <BriefEditForm projectId={projectId} brief={brief} defaultTitle={brief.title ?? ""} defaultSummary={brief.summary ?? ""} expectedRevision={brief.revision} />
          <button onClick={()=>setEditing(false)} className="text-xs underline">Cancelar edición</button>
        </>
      )}
    </div>
  );
}
