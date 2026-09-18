"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import type { InvitationAsset } from "@/invitations/runtime/types";

type GalleryProps = { images: readonly Pick<InvitationAsset, "src" | "alt">[]; className?: string; max?: number; };

/** Small accessible gallery/lightbox behavior; grid and image sizing belong to the caller. */
export function Gallery({ images, className, max = 12 }: GalleryProps) {
  const items = images.filter((image) => image.src).slice(0, max);
  const [selected, setSelected] = useState<(typeof items)[number] | null>(null);
  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setSelected(null); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [selected]);
  if (items.length === 0) return null;
  return <>
    <div className={className}>
      {items.map((image, index) => <button key={`${image.src}-${index}`} type="button" onClick={() => setSelected(image)} aria-label={`Ver imagen ${index + 1}`}>
        <img src={image.src} alt={image.alt} loading="lazy" />
      </button>)}
    </div>
    {selected ? <div role="dialog" aria-modal="true" aria-label={selected.alt} onClick={() => setSelected(null)}>
      <img src={selected.src} alt={selected.alt} />
      <button type="button" onClick={() => setSelected(null)}>Cerrar</button>
    </div> : null}
  </>;
}
