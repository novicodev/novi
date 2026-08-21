"use client";

import { useState } from "react";

type Props = {
  images: string[];
  max?: number;
  className?: string;
};

/**
 * Shared gallery — behavior only (max 12, 5MB/mime is validated upstream via Zod).
 * Grid layout is agnostic; template injects spacing via className.
 * Uses plain <img> with loading lazy; qr external uses unoptimized (no next/image optimize).
 */
export function ImageGallery({ images, max = 12, className }: Props) {
  const [selected, setSelected] = useState<string | null>(null);

  const list = (images ?? []).filter(Boolean).slice(0, max);

  if (list.length === 0) return null;

  return (
    <>
      <div className={className ?? "grid grid-cols-2 gap-3 sm:grid-cols-3"}>
        {list.map((src, idx) => (
          <button
            key={`${src}-${idx}`}
            type="button"
            onClick={() => setSelected(src)}
            className="group overflow-hidden rounded-lg border border-black/5 bg-card"
            aria-label={`Ver foto ${idx + 1}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={`Foto ${idx + 1}`}
              className="h-40 w-full object-cover transition group-hover:scale-[1.02] sm:h-48"
              loading="lazy"
            />
          </button>
        ))}
      </div>

      {selected ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={selected}
            alt="Foto seleccionada"
            className="max-h-[85vh] max-w-full rounded-lg object-contain"
          />
          <button
            type="button"
            aria-label="Cerrar"
            onClick={() => setSelected(null)}
            className="absolute right-4 top-4 rounded-full bg-white/90 px-3 py-1 text-sm font-medium text-black"
          >
            Cerrar
          </button>
        </div>
      ) : null}
    </>
  );
}
