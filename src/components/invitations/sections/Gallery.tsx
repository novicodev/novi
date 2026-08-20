"use client";

import { useState } from "react";

type Props = {
  gallery: string[];
};

export function Gallery({ gallery }: Props) {
  const [selected, setSelected] = useState<string | null>(null);

  if (!gallery || gallery.length === 0) return null;

  return (
    <section className="mx-auto max-w-3xl px-6 py-12">
      <h2 className="text-center text-2xl font-semibold tracking-tight">Galería</h2>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {gallery.map((src, idx) => (
          <button
            key={`${src}-${idx}`}
            type="button"
            onClick={() => setSelected(src)}
            className="group overflow-hidden rounded-lg border bg-card"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={`Foto ${idx + 1}`}
              className="h-40 w-full object-cover transition group-hover:scale-105 sm:h-48"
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
    </section>
  );
}
