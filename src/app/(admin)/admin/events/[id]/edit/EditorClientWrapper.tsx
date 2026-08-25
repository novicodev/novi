"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEditorStore } from "@/stores/editorStore";
import { publishEvent, updateDraftConfig } from "@/lib/actions/events";
import { uploadGalleryImage } from "@/lib/actions/storage";
import { getTemplate } from "@/templates/registry";
import { getRenderer } from "@/invitations/renderer/InvitationRenderer";
import type { InvitationConfig } from "@/lib/validation/invitation";
import type { EditorEventMeta } from "@/stores/editorStore";

type Props = {
  eventMeta: EditorEventMeta;
  initialConfig: InvitationConfig;
  eventName: string;
  eventStatus: string;
};

// ── Sub-components for config panels ──────────────────────────────────────

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-white p-4 dark:bg-zinc-950 dark:border-zinc-800">
      <h3 className="mb-3 text-sm font-semibold tracking-tight">{title}</h3>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
        {label}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "rounded-md border px-3 py-2 text-sm bg-white dark:bg-zinc-900 dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:focus:ring-white/10";

export function EditorClientWrapper({
  eventMeta,
  initialConfig,
  eventName,
  eventStatus,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [publishMessage, setPublishMessage] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "informacion" | "hero" | "gallery" | "rsvp" | "theme"
  >("informacion");
  const [galleryInput, setGalleryInput] = useState("");

  const initialize = useEditorStore((s) => s.initialize);
  const config = useEditorStore((s) => s.config);
  const isDirty = useEditorStore((s) => s.isDirty);
  const isSaving = useEditorStore((s) => s.isSaving);
  const hasPublishableChanges = useEditorStore((s) => s.hasPublishableChanges);
  const setSaving = useEditorStore((s) => s.setSaving);
  const markSaved = useEditorStore((s) => s.markSaved);
  const updateSection = useEditorStore((s) => s.updateSection);
  const setGallery = useEditorStore((s) => s.setGallery);

  // Hydrate Zustand once on mount (and when initialConfig identity changes)
  useEffect(() => {
    initialize(eventMeta, initialConfig);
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
        setSaveMessage(`Error: ${result.error}`);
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

  async function handleGalleryFileUpload(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const g = config?.gallery ?? [];
    if (g.length >= 12) {
      setSaveMessage("Galería llena (máx 12)");
      setTimeout(() => setSaveMessage(null), 2000);
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSaveMessage("Archivo demasiado grande (máx 5 MB)");
      setTimeout(() => setSaveMessage(null), 2000);
      e.target.value = "";
      return;
    }
    if (!file.type.startsWith("image/")) {
      setSaveMessage("Solo imágenes permitidas");
      setTimeout(() => setSaveMessage(null), 2000);
      e.target.value = "";
      return;
    }
    setIsUploading(true);
    setSaveMessage(null);
    const formData = new FormData();
    formData.set("file", file);
    formData.set("kind", "gallery");
    const result = await uploadGalleryImage(eventMeta.id, formData);
    setIsUploading(false);
    e.target.value = "";
    if (!result.success) {
      const msg =
        result.code === "GALLERY_LIMIT"
          ? "Galería llena (máx 12)"
          : result.code === "FILE_TOO_LARGE"
            ? "Archivo demasiado grande (máx 5 MB)"
            : result.code === "INVALID_MIME_TYPE"
              ? "Formato no permitido (use JPG, PNG, WebP, GIF)"
              : `Error al subir: ${result.error}`;
      setSaveMessage(msg);
      setTimeout(() => setSaveMessage(null), 3000);
      return;
    }
    const url = result.data.publicUrl;
    setGallery([...g, url]);
    setSaveMessage("Imagen subida ✓ — guarda para persistir");
    setTimeout(() => setSaveMessage(null), 2000);
  }

  // Gallery helpers — add via URL then remove/reorder
  function addGalleryUrl() {
    const url = galleryInput.trim();
    if (!url) return;
    const g = config?.gallery ?? [];
    if (g.length >= 12) {
      setSaveMessage("Galería llena (máx 12)");
      setTimeout(() => setSaveMessage(null), 2000);
      return;
    }
    setGallery([...g, url]);
    setGalleryInput("");
  }

  function removeGalleryIndex(idx: number) {
    const g = config?.gallery ?? [];
    setGallery(g.filter((_, i) => i !== idx));
  }

  function moveGallery(idx: number, dir: -1 | 1) {
    const g = config?.gallery ?? [];
    const next = [...g];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setGallery(next);
  }

  // Strict-null preview dispatch — unknown/unset template renders empty (no basic default)
  const PreviewRenderer = getRenderer(eventMeta.template);

  const tabs: { id: typeof activeTab; label: string }[] = [
    { id: "informacion", label: "Información" },
    { id: "hero", label: "Hero" },
    { id: "gallery", label: "Galería" },
    { id: "rsvp", label: "RSVP" },
    { id: "theme", label: "Tema" },
  ];

  return (
    <div className="space-y-4" data-testid="editor-shell">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/events"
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
        {/* Left: config panels */}
        <div className="space-y-4 lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto lg:pr-2">
          {/* Tabs */}
          <div className="flex gap-1 overflow-x-auto rounded-lg border bg-white p-1 dark:bg-zinc-950 dark:border-zinc-800">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={
                  activeTab === t.id
                    ? "rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-white dark:text-zinc-900"
                    : "rounded-md px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === "informacion" ? (
            <>
              <SectionCard title="Información del evento">
                <Field label="Nombre">
                  <input
                    className={inputClass}
                    value={config.event.name}
                    onChange={(e) => updateSection("event", { name: e.target.value })}
                    placeholder="Valentina XV"
                  />
                </Field>
                <Field label="Protagonistas">
                  <input
                    className={inputClass}
                    value={config.event.protagonists ?? ""}
                    onChange={(e) =>
                      updateSection("event", { protagonists: e.target.value || null })
                    }
                    placeholder="Valentina"
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Fecha">
                    <input
                      type="date"
                      className={inputClass}
                      value={config.event.date ?? ""}
                      onChange={(e) =>
                        updateSection("event", { date: e.target.value || null })
                      }
                    />
                  </Field>
                  <Field label="Hora">
                    <input
                      type="time"
                      className={inputClass}
                      value={config.event.time ?? ""}
                      onChange={(e) =>
                        updateSection("event", { time: e.target.value || null })
                      }
                    />
                  </Field>
                </div>
                <Field label="Ubicación (texto)">
                  <input
                    className={inputClass}
                    value={config.event.location ?? ""}
                    onChange={(e) =>
                      updateSection("event", { location: e.target.value || null })
                    }
                    placeholder="Salón Las Flores"
                  />
                </Field>
                <Field label="Descripción">
                  <textarea
                    className={inputClass}
                    rows={3}
                    value={config.event.description ?? ""}
                    onChange={(e) =>
                      updateSection("event", { description: e.target.value || null })
                    }
                    placeholder="Te esperamos para celebrar..."
                  />
                </Field>
              </SectionCard>

              <SectionCard title="Countdown">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={config.countdown.enabled}
                    onChange={(e) =>
                      updateSection("countdown", { enabled: e.target.checked })
                    }
                  />
                  Mostrar cuenta regresiva
                </label>
                <Field label="Título countdown">
                  <input
                    className={inputClass}
                    value={config.countdown.title ?? ""}
                    onChange={(e) =>
                      updateSection("countdown", { title: e.target.value || null })
                    }
                    placeholder="Faltan..."
                  />
                </Field>
                <Field label="Fecha objetivo (ISO)">
                  <input
                    type="date"
                    className={inputClass}
                    value={config.countdown.targetDate ?? config.event.date ?? ""}
                    onChange={(e) =>
                      updateSection("countdown", {
                        targetDate: e.target.value || null,
                      })
                    }
                  />
                </Field>
              </SectionCard>

              <SectionCard title="Ubicación / Mapa">
                <Field label="Nombre del lugar">
                  <input
                    className={inputClass}
                    value={config.location.name ?? ""}
                    onChange={(e) =>
                      updateSection("location", { name: e.target.value || null })
                    }
                    placeholder="Salón Las Flores"
                  />
                </Field>
                <Field label="Dirección">
                  <input
                    className={inputClass}
                    value={config.location.address ?? ""}
                    onChange={(e) =>
                      updateSection("location", { address: e.target.value || null })
                    }
                    placeholder="Av. Reforma 123"
                  />
                </Field>
                <Field label="URL de Maps">
                  <input
                    className={inputClass}
                    value={config.location.mapsUrl ?? ""}
                    onChange={(e) =>
                      updateSection("location", { mapsUrl: e.target.value || null })
                    }
                    placeholder="https://maps.google.com/..."
                  />
                </Field>
                <Field label="Descripción ubicación">
                  <textarea
                    className={inputClass}
                    rows={2}
                    value={config.location.description ?? ""}
                    onChange={(e) =>
                      updateSection("location", { description: e.target.value || null })
                    }
                  />
                </Field>
              </SectionCard>
            </>
          ) : null}

          {activeTab === "hero" ? (
            <SectionCard title="Hero">
              <Field label="Título">
                <input
                  className={inputClass}
                  value={config.hero.title}
                  onChange={(e) => updateSection("hero", { title: e.target.value })}
                  placeholder="¡Estás invitado!"
                />
              </Field>
              <Field label="Subtítulo">
                <input
                  className={inputClass}
                  value={config.hero.subtitle ?? ""}
                  onChange={(e) =>
                    updateSection("hero", { subtitle: e.target.value || null })
                  }
                  placeholder="Acompáñanos a celebrar"
                />
              </Field>
              <Field label="Imagen (URL)">
                <input
                  className={inputClass}
                  value={config.hero.image ?? ""}
                  onChange={(e) =>
                    updateSection("hero", { image: e.target.value || null })
                  }
                  placeholder="https://.../hero.jpg"
                />
                <span className="text-xs text-zinc-400">
                  Pega una URL o sube via Galería (Storage path se resuelve automáticamente).
                </span>
              </Field>
            </SectionCard>
          ) : null}

          {activeTab === "gallery" ? (
            <SectionCard title="Galería">
              <p className="text-xs text-zinc-500">
                Máx 12 imágenes · 5 MB por imagen · Formatos: JPG, PNG, WebP, GIF
              </p>
              {/* File upload — Storage */}
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2">
                  <span className="rounded-md border bg-white px-3 py-2 text-xs font-medium dark:bg-zinc-900 dark:border-zinc-700 cursor-pointer">
                    {isUploading ? "Subiendo…" : "Subir imagen"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleGalleryFileUpload}
                    disabled={isUploading || (config?.gallery.length ?? 0) >= 12}
                    className="hidden"
                  />
                  <span className="text-xs text-zinc-400">
                    {isUploading ? "Subiendo a Storage…" : "o pega una URL abajo"}
                  </span>
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  className={`${inputClass} flex-1`}
                  value={galleryInput}
                  onChange={(e) => setGalleryInput(e.target.value)}
                  placeholder="https://.../foto.jpg"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addGalleryUrl();
                    }
                  }}
                />
                <button
                  onClick={addGalleryUrl}
                  className="rounded-md bg-zinc-900 px-3 py-2 text-sm text-white dark:bg-white dark:text-zinc-900"
                >
                  Añadir
                </button>
              </div>
              {config.gallery.length === 0 ? (
                <p className="text-xs text-zinc-400">Sin imágenes aún.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {config.gallery.map((url, idx) => (
                     <li
                       key={`${url}-${idx}`}
                       className="flex items-center gap-2 rounded border bg-zinc-50 px-2 py-1 text-xs dark:bg-zinc-900 dark:border-zinc-800"
                     >
                       {/* thumbnail */}
                       {/* eslint-disable @next/next/no-img-element */}
                       <img
                         src={url}
                         alt=""
                         className="h-8 w-8 rounded object-cover bg-zinc-200 dark:bg-zinc-800 shrink-0"
                         onError={(e) => {
                           (e.target as HTMLImageElement).style.display = "none";
                         }}
                       />
                       <span className="flex-1 truncate">{url}</span>
                      <button
                        onClick={() => moveGallery(idx, -1)}
                        disabled={idx === 0}
                        className="rounded px-1 hover:bg-zinc-200 disabled:opacity-30 dark:hover:bg-zinc-700"
                        title="Mover arriba"
                      >
                        ↑
                      </button>
                      <button
                        onClick={() => moveGallery(idx, 1)}
                        disabled={idx === config.gallery.length - 1}
                        className="rounded px-1 hover:bg-zinc-200 disabled:opacity-30 dark:hover:bg-zinc-700"
                        title="Mover abajo"
                      >
                        ↓
                      </button>
                      <button
                        onClick={() => removeGalleryIndex(idx)}
                        className="rounded px-2 py-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                      >
                        Quitar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-xs text-zinc-400">
                {config.gallery.length} / 12 imágenes
              </p>
            </SectionCard>
          ) : null}

          {activeTab === "rsvp" ? (
            <SectionCard title="RSVP">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={config.rsvp.enabled}
                  onChange={(e) => updateSection("rsvp", { enabled: e.target.checked })}
                />
                Habilitar RSVP
              </label>
              <Field label="Texto RSVP">
                <textarea
                  className={inputClass}
                  rows={2}
                  value={config.rsvp.text ?? ""}
                  onChange={(e) => updateSection("rsvp", { text: e.target.value || null })}
                  placeholder="Confirma tu asistencia..."
                />
              </Field>
              <Field label="WhatsApp">
                <input
                  className={inputClass}
                  value={config.rsvp.whatsappNumber ?? ""}
                  onChange={(e) =>
                    updateSection("rsvp", { whatsappNumber: e.target.value || null })
                  }
                  placeholder="+52 55 1234 5678"
                />
              </Field>
            </SectionCard>
          ) : null}

          {activeTab === "theme" ? (
            <SectionCard title="Tema">
              <Field label="Color primario">
                <input
                  type="color"
                  value={config.theme.primaryColor ?? "#111827"}
                  onChange={(e) =>
                    updateSection("theme", { primaryColor: e.target.value })
                  }
                  className="h-10 w-full cursor-pointer rounded border dark:border-zinc-700"
                />
              </Field>
              <Field label="Color secundario">
                <input
                  type="color"
                  value={config.theme.secondaryColor ?? "#6b7280"}
                  onChange={(e) =>
                    updateSection("theme", { secondaryColor: e.target.value })
                  }
                  className="h-10 w-full cursor-pointer rounded border dark:border-zinc-700"
                />
              </Field>
              <Field label="Fuente">
                <input
                  className={inputClass}
                  value={config.theme.fontFamily ?? ""}
                  onChange={(e) =>
                    updateSection("theme", { fontFamily: e.target.value || null })
                  }
                  placeholder="Georgia, serif"
                />
              </Field>
            </SectionCard>
          ) : null}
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
