"use client";
/* eslint-disable @next/next/no-img-element -- Signed and opaque runtime URLs must be used directly. */

import { useEffect, useRef, useState } from "react";
import type { Photo } from "../scenes/facts";
import styles from "./PhotoGallery.module.css";

/**
 * The photos of the order, readable without a scene, and a viewer to see each
 * one whole. The scene of each design places the buttons over its own drawing;
 * the viewer takes its colors from `--viewer-back`, `--viewer-ink` and `--viewer-key`.
 */
export function PhotoGallery({ photos }: { photos: readonly Photo[] }) {
  const viewer = useRef<HTMLDialogElement>(null), strip = useRef<HTMLDivElement>(null);
  const [first, setFirst] = useState<number | null>(null), [current, setCurrent] = useState(0);
  const open = first !== null;

  useEffect(() => {
    if (first === null || !viewer.current || !strip.current) return;
    viewer.current.showModal();
    strip.current.scrollTo({ left: first * strip.current.clientWidth, behavior: "instant" });
    strip.current.focus({ preventScroll: true });
  }, [first]);
  const show = (index: number) => { setCurrent(index); setFirst(index); };
  const go = (index: number) => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    strip.current?.scrollTo({ left: index * strip.current.clientWidth, behavior: still ? "instant" : "smooth" });
  };
  const several = photos.length > 1;
  return <>
    <ul className={styles.photos} data-gallery="">
      {photos.map(({ src, alt }, index) => <li key={src}>
        <button type="button" aria-label={`Ampliar: ${alt}`} onClick={() => show(index)}><img src={src} alt={alt} loading="lazy" decoding="async" /></button>
      </li>)}
    </ul>
    <dialog ref={viewer} className={styles.viewer} aria-label="Fotos" onClose={() => setFirst(null)}>
      {open && <>
        <div ref={strip} className={styles.strip} tabIndex={0} role="group" aria-label="Desliza para ver las demás"
          onScroll={({ currentTarget }) => setCurrent(Math.round(currentTarget.scrollLeft / Math.max(1, currentTarget.clientWidth)))}
          onClick={(event) => { if (!(event.target as Element).matches("img")) viewer.current?.close(); }}>
          {photos.map(({ src, alt }) => <figure key={src}><img src={src} alt={alt} /></figure>)}
        </div>
        <button type="button" className={styles.close} onClick={() => viewer.current?.close()} aria-label="Cerrar"><span aria-hidden="true">×</span></button>
        {several && <div className={styles.steps}>
          <button type="button" onClick={() => go(current - 1)} disabled={current === 0} aria-label="Foto anterior"><span aria-hidden="true">‹</span></button>
          <p aria-live="polite">{Math.min(current, photos.length - 1) + 1} de {photos.length}</p>
          <button type="button" onClick={() => go(current + 1)} disabled={current >= photos.length - 1} aria-label="Foto siguiente"><span aria-hidden="true">›</span></button>
        </div>}
      </>}
    </dialog>
  </>;
}
