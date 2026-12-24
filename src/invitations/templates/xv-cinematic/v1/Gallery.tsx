"use client";
/* eslint-disable @next/next/no-img-element -- bounded local optimized study assets */

import { useEffect, useRef, useState } from "react";
import type { CinematicStudy } from "./fixtures";
import styles from "./Invitation.module.css";

export function Gallery({ images }: { images: CinematicStudy["gallery"] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<(typeof images)[number] | null>(null);
  useEffect(() => {
    if (selected && !dialog.current?.open) dialog.current?.showModal();
  }, [selected]);

  return <>
    <div className={styles.galleryStrip}>
      {images.map((image, index) => <figure key={image.src} className={styles.galleryPhoto}>
        <a href={image.src} aria-label={`Ampliar fotografía ${index + 1}: ${image.caption}`} onClick={(event) => {
          event.preventDefault();
          setSelected(image);
        }}>
          <img src={image.src} alt={image.alt} width={image.width} height={image.height} loading="lazy" decoding="async" />
          <span aria-hidden="true">↗</span>
        </a>
        <figcaption><span>0{index + 1}</span>{image.caption}</figcaption>
      </figure>)}
    </div>
    <dialog ref={dialog} className={styles.lightbox} aria-label="Fotografía ampliada de muestra" onKeyDown={(event) => {
      if (event.key === "Tab") {
        event.preventDefault();
        dialog.current?.querySelector("button")?.focus();
      }
    }} onClose={() => setSelected(null)} onClick={(event) => {
      if (event.target === event.currentTarget) dialog.current?.close();
    }}>
      {selected && <><img src={selected.src} alt={selected.alt} width={selected.width} height={selected.height} /><p>{selected.caption}</p></>}
      <button type="button" onClick={() => dialog.current?.close()} autoFocus>Cerrar fotografía ×</button>
    </dialog>
  </>;
}
