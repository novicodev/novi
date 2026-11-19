"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./cinematic.module.css";

export function Cinematic() {
  const root = useRef<HTMLElement>(null);
  const [staticView, setStaticView] = useState(false);
  const opening = useRef<HTMLDivElement>(null);
  const chapter = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const shortViewport = window.matchMedia("(max-height: 680px)");
    let frame = 0;
    function update() {
      frame = 0;
      if (!element || element.dataset.motion !== "true") return;
      const bounds = element.getBoundingClientRect();
      const distance = bounds.height - window.innerHeight;
      const progress = Math.max(0, Math.min(1, -bounds.top / distance));
      if (opening.current) opening.current.inert = progress > .55;
      if (chapter.current) chapter.current.inert = progress < .65;
      // One continuous shot. The image moves first; the reading plane follows.
      element.style.setProperty("--p", String(progress));
      element.style.setProperty("--reading", String(Math.max(0, Math.min(1, (progress - .48) / .32))));
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    function configure() {
      if (!element) return;
      const enabled = !preference.matches && !shortViewport.matches && !staticView;
      element.dataset.motion = String(enabled);
      if (enabled) schedule();
      else {
        element.style.removeProperty("--p");
        if (opening.current) opening.current.inert = false;
        if (chapter.current) chapter.current.inert = false;
      }
    }
    configure();
    preference.addEventListener("change", configure);
    shortViewport.addEventListener("change", configure);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      preference.removeEventListener("change", configure);
      shortViewport.removeEventListener("change", configure);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      delete element.dataset.motion;
    };
  }, [staticView]);

  return <main className={styles.experience}>
    <header className={styles.tools}>
      <a href="#opening" aria-label="Volver al inicio">novi<span> / cinematic study 01</span></a>
      <button type="button" onClick={() => setStaticView(!staticView)} aria-pressed={staticView}>
        {staticView ? "Activar movimiento" : "Ver sin movimiento"}
      </button>
    </header>
    <section ref={root} className={styles.sequence} id="opening" aria-label="Los XV de Alma: apertura y bienvenida">
      <div className={styles.stage}>
        <div className={styles.photograph} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- local, preoptimized experimental photograph */}
          <img src="/experiments/xv-cinematic/flowers.webp" width="1600" height="2000" alt="" fetchPriority="high" decoding="async" />
          <div className={styles.photoShade} />
        </div>
        <div ref={opening} className={styles.opening}>
          <p className={styles.edition}>Una nueva etapa <span>XV / 01</span></p>
          <div className={styles.title}>
            <p>Mis quince años</p>
            <h1>Alma<span aria-hidden="true">.</span></h1>
            <p className={styles.subtitle}>Todo comienza con una ilusión.</p>
          </div>
          <a className={styles.scroll} href="#chapter">Desliza para descubrir <span aria-hidden="true">↓</span></a>
          <span className={styles.sideNote} aria-hidden="true">El arte de comenzar</span>
        </div>
        <section ref={chapter} className={styles.chapter} aria-labelledby="chapter-title">
          <p className={styles.chapterNumber}>01 <span> / El comienzo</span></p>
          <h2 id="chapter-title">Hay momentos<br />que merecen<br /><em>florecer.</em></h2>
          <p className={styles.message}>Una pausa. Una ilusión. El comienzo de algo hermoso.</p>
          <p className={styles.invitation}>Mis quince años.<br />Un nuevo capítulo por compartir.</p>
          <a href="#review" className={styles.continue}>Continuar <span aria-hidden="true">↗</span></a>
        </section>
        <p className={styles.folio} aria-hidden="true">ALMA <span>Una historia que comienza / XV</span></p>
      </div>
      <div id="chapter" className={styles.chapterAnchor} />
    </section>
    <footer id="review" className={styles.review}>
      <p>Novi Cinematic · Estudio 01</p>
      <h2>El inicio de<br /><em>otra mirada.</em></h2>
      <p>Demostración visual · nombre ficticio · fotografía de muestra.</p>
      <a href="#opening">Volver al comienzo ↑</a>
    </footer>
  </main>;
}
