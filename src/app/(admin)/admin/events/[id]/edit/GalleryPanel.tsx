"use client";

import { useState } from "react";
import { uploadGalleryImage } from "@/lib/actions/storage";
import { SectionCard } from "./DefinitionSection";
import { inputClass } from "./DefinitionField";

/**
 * Bespoke gallery panel (spec: schema-driven-editor — bespoke slot).
 *
 * Extracted VERBATIM from the hand-written EditorClientWrapper JSX: Storage
 * upload + add-via-URL + reorder + limit-12 is not expressible as a simple
 * field, so its ComponentDefinition declares panel kind "bespoke" with
 * bespokeId "gallery" and the editor resolves it through BESPOKE_PANELS.
 * Value flow is unchanged: mutations call setGallery on the Zustand store;
 * user feedback routes through the shared toast via `notify`.
 */

export type GalleryPanelProps = {
  eventId: string;
  gallery: string[];
  onGalleryChange: (next: string[]) => void;
  /** Shared toast message — mirrors the wrapper's saveMessage (timeout auto-clear). */
  notify: (message: string, timeoutMs?: number) => void;
};

export function GalleryPanel({
  eventId,
  gallery,
  onGalleryChange,
  notify,
}: GalleryPanelProps) {
  const [galleryInput, setGalleryInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  async function handleGalleryFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (gallery.length >= 12) {
      notify("Galería llena (máx 12)");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify("Archivo demasiado grande (máx 5 MB)");
      e.target.value = "";
      return;
    }
    if (!file.type.startsWith("image/")) {
      notify("Solo imágenes permitidas");
      e.target.value = "";
      return;
    }
    setIsUploading(true);
    const formData = new FormData();
    formData.set("file", file);
    formData.set("kind", "gallery");
    const result = await uploadGalleryImage(eventId, formData);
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
      notify(msg, 3000);
      return;
    }
    const url = result.data.publicUrl;
    onGalleryChange([...gallery, url]);
    notify("Imagen subida ✓ — guarda para persistir");
  }

  // Gallery helpers — add via URL then remove/reorder
  function addGalleryUrl() {
    const url = galleryInput.trim();
    if (!url) return;
    if (gallery.length >= 12) {
      notify("Galería llena (máx 12)");
      return;
    }
    onGalleryChange([...gallery, url]);
    setGalleryInput("");
  }

  function removeGalleryIndex(idx: number) {
    onGalleryChange(gallery.filter((_, i) => i !== idx));
  }

  function moveGallery(idx: number, dir: -1 | 1) {
    const next = [...gallery];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    onGalleryChange(next);
  }

  return (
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
            disabled={isUploading || gallery.length >= 12}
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
      {gallery.length === 0 ? (
        <p className="text-xs text-zinc-400">Sin imágenes aún.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {gallery.map((url, idx) => (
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
                disabled={idx === gallery.length - 1}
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
        {gallery.length} / 12 imágenes
      </p>
    </SectionCard>
  );
}
