"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEditorStore } from "@/stores/editorStore";
import { publishEvent, updateDraftConfig } from "@/lib/actions/events";
import { getTemplate } from "@/invitations/legacy/templates/registry";
import { getRenderer } from "@/invitations/legacy/InvitationRenderer";
import { buildEditorModel } from "@/lib/editor/generateEditorModel";
import type { ComponentDefinition } from "@/lib/editor/definitions";
import type { EditorEventMeta } from "@/stores/editorStore";
import type { InvitationConfig } from "@/lib/validation/invitation";
import { DefinitionSection } from "./DefinitionSection";
import { GalleryPanel, type GalleryPanelProps } from "./GalleryPanel";

type Props = {
  eventMeta: EditorEventMeta;
  /** Parsed draft config. Omitted when configInvalid (no data to edit). */
  initialConfig?: InvitationConfig;
  eventName: string;
  eventStatus: string;
  /**
   * Explicit invalid-config state (spec: config-migration / No Silent Draft
   * Reset): the stored draft_config failed migration + parse, so the editor
   * renders an explanatory panel instead of silently substituting defaults.
   */
  configInvalid?: boolean;
};

/**
 * Bespoke panel slots (design decision 3): every ComponentDefinition is either
 * a fields panel or a declared bespoke id, resolved here — the only place a
 * bespoke id is looked up. The definitions completeness test (PR-1) cross-
 * checks both directions, so a bespoke definition without a registered panel
 * (or an orphan bespoke id) fails the suite.
 */
const BESPOKE_PANELS: Record<string, React.ComponentType<GalleryPanelProps>> = {
  gallery: GalleryPanel,
};

export function EditorClientWrapper({
  eventMeta,
  initialConfig,
  eventName,
  eventStatus,
  configInvalid = false,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [publishMessage, setPublishMessage] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);

  const initialize = useEditorStore((s) => s.initialize);
  const config = useEditorStore((s) => s.config);
  const isDirty = useEditorStore((s) => s.isDirty);
  const isSaving = useEditorStore((s) => s.isSaving);
  const hasPublishableChanges = useEditorStore((s) => s.hasPublishableChanges);
  const setSaving = useEditorStore((s) => s.setSaving);
  const markSaved = useEditorStore((s) => s.markSaved);
  const setGallery = useEditorStore((s) => s.setGallery);

  // Generated editor model (spec: schema-driven-editor) — tabs and panels
  // derive entirely from the template's ComponentDefinitions in registry
  // data; zero template-id literals live in editor code.
  const definitions = getTemplate(eventMeta.template)?.definitions;
  const tabs = useMemo(
    () => buildEditorModel((definitions ?? []) as readonly ComponentDefinition[]),
    [definitions]
  );
  const [activeTabId, setActiveTabId] = useState<string>(tabs[0]?.id ?? "");
  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  // Shared toast for gallery feedback (timeout auto-clear, same UX as before).
  const notify = (message: string, timeoutMs = 2000) => {
    setSaveMessage(message);
    setTimeout(() => setSaveMessage(null), timeoutMs);
  };

  // Hydrate Zustand once on mount (and when initialConfig identity changes).
  // Guarded: the invalid-config state has no config to hydrate.
  useEffect(() => {
    if (initialConfig) initialize(eventMeta, initialConfig);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventMeta.id]);

  // beforeunload guard when isDirty
  useEffect(() => {
    if (!isDirty) return;
    function handler(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  // Explicit invalid-config state — BEFORE the loading branch: there is no
  // config to load. The stored draft was NOT modified or replaced (the user
  // is informed; recovery is a manual/ops decision, not a silent overwrite).
  if (configInvalid) {
    return (
      <div className="space-y-4" data-testid="config-invalid">
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-6 dark:border-amber-700 dark:bg-amber-950/40">
          <h1 className="text-lg font-semibold text-amber-900 dark:text-amber-200">
            Configuración inválida
          </h1>
          <p className="mt-2 max-w-prose text-sm text-amber-800 dark:text-amber-300">
            El borrador de <strong>{eventName}</strong> no se pudo interpretar
            (posible dato corrupto o de una versión incompatible). No se
            modificó nada: el contenido guardado permanece intacto.
          </p>
          <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
            Estado del evento: {eventStatus}
          </p>
          <Link
            href="/admin/projects"
            className="mt-4 inline-block rounded-md border bg-white px-3 py-1.5 text-xs dark:bg-zinc-900 dark:border-zinc-700"
          >
            ← Volver a proyectos
          </Link>
        </div>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="rounded-lg border bg-white p-8 text-sm text-zinc-500 dark:bg-zinc-950">
        Cargando editor…
      </div>
    );
  }

  function handleSave() {
    const current = useEditorStore.getState().config;
    if (!current) return;
    setSaving(true);
    setSaveMessage(null);
    startTransition(async () => {
      const result = await updateDraftConfig(eventMeta.id, current);
      setSaving(false);
      if (!result.success) {
        // Multi-issue surfacing (spec: invitation-editor): list EVERY
        // validation issue with its field path — never only issues[0]
        // (result.error). Non-validation failures (DB/auth) keep the
        // plain error message.
        const detail =
          result.issues && result.issues.length > 0
            ? result.issues
                .map((issue) => `${issue.path}: ${issue.message}`)
                .join(" · ")
            : result.error;
        setSaveMessage(`Error: ${detail}`);
        return;
      }
      markSaved();
      setSaveMessage("Guardado ✓");
      router.refresh();
      setTimeout(() => setSaveMessage(null), 2000);
    });
  }

  function handlePublish() {
    if (!hasPublishableChanges) return;
    setIsPublishing(true);
    setPublishMessage(null);
    setSaveMessage(null);
    startTransition(async () => {
      const result = await publishEvent(eventMeta.id);
      setIsPublishing(false);
      if (!result.success) {
        if (result.code === "PUBLISH_VALIDATION_FAILED") {
          setPublishMessage(`No se puede publicar: ${result.error}`);
        } else {
          setPublishMessage(`Error al publicar: ${result.error}`);
        }
        setTimeout(() => setPublishMessage(null), 4000);
        return;
      }
      setPublishMessage("¡Publicado ✓!");
      router.refresh();
      setTimeout(() => setPublishMessage(null), 3000);
    });
  }

  // Strict-null preview dispatch — unknown/unset template renders empty (no basic default)
  const PreviewRenderer = getRenderer(eventMeta.template);

  return (
    <div className="space-y-4" data-testid="editor-shell">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/projects"
            className="rounded-md border bg-white px-3 py-1.5 text-xs dark:bg-zinc-900 dark:border-zinc-700"
          >
            ← Volver
          </Link>
          <div>
            <h1 className="text-lg font-semibold leading-tight">{eventName}</h1>
            <p className="text-xs text-zinc-500">
              /{eventMeta.slug} · {eventStatus} ·{" "}
              <span className="inline-flex rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] dark:bg-zinc-800">
                {getTemplate(eventMeta.template)?.name ?? eventMeta.template}
              </span>
              {isDirty ? <span className="ml-2 text-amber-600">· sin guardar</span> : null}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2" data-testid="toast-message">
          {saveMessage ? (
            <span className="text-xs text-zinc-600 dark:text-zinc-400">{saveMessage}</span>
          ) : null}
          {publishMessage ? (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {publishMessage}
            </span>
          ) : null}
        </div>
          <button
            onClick={handleSave}
            disabled={!isDirty || isSaving || isPending}
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-40 dark:bg-white dark:text-zinc-900"
          >
            {isSaving || isPending ? "Guardando…" : "Guardar"}
          </button>
          <button
            onClick={handlePublish}
            disabled={!hasPublishableChanges || isPublishing || isPending}
            title={
              hasPublishableChanges
                ? "Publicar invitación"
                : "Requiere fecha y título para publicar"
            }
            className="rounded-md border bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-40 dark:bg-zinc-900 dark:border-zinc-700"
          >
            {isPublishing ? "Publicando…" : "Publicar"}
          </button>
        </div>
      </div>

      {/* Two-pane: config left + preview right */}
      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        {/* Left: config panels — generated from definitions */}
        <div className="space-y-4 lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto lg:pr-2">
          {/* Tabs — generated: first-appearance order over definition data */}
          <div className="flex gap-1 overflow-x-auto rounded-lg border bg-white p-1 dark:bg-zinc-950 dark:border-zinc-800">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTabId(t.id)}
                className={
                  activeTab?.id === t.id
                    ? "rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-white dark:text-zinc-900"
                    : "rounded-md px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab?.panels.map((panel) => {
            if (panel.kind === "fields") {
              return (
                <DefinitionSection key={panel.sectionId} panel={panel} config={config} />
              );
            }
            const BespokePanel = BESPOKE_PANELS[panel.bespokeId];
            return BespokePanel ? (
              <BespokePanel
                key={panel.sectionId}
                eventId={eventMeta.id}
                gallery={config.gallery}
                onGalleryChange={setGallery}
                notify={notify}
              />
            ) : null;
          })}
        </div>

        {/* Right: preview — pure InvitationRenderer, no queries */}
        <div className="rounded-lg border bg-white p-2 dark:bg-zinc-950 dark:border-zinc-800 lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto">
          <div className="mb-2 flex items-center justify-between px-2 pt-1">
            <span className="text-xs font-medium text-zinc-500">Vista previa</span>
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
              preview
            </span>
          </div>
          <div className="overflow-hidden rounded border dark:border-zinc-800">
            {/* eslint-disable-next-line react-hooks/static-components -- PreviewRenderer is a module-cached component from getRenderer, not created during render */}
            {PreviewRenderer ? <PreviewRenderer config={config} preview /> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
