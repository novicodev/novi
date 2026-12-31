"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import styles from "./DemoFrame.module.css";

/** Demo data is fictitious, so its confirmation must not write to a real number, and its signature must not count as a visit from an invitation. */
function keepDemoApart(event: MouseEvent) {
  const link = (event.target as Element).closest("a");
  if (link?.matches('[href^="https://wa.me/"]')) event.preventDefault();
  if (link?.matches("[data-signature]")) link.setAttribute("href", "/invitaciones");
}

/** Frame shared by the demos this app renders itself. `catalogHref` opens the catalog on another celebration than its first. `fullCover` is for designs whose cover fills the screen with texts at the bottom. */
export function DemoFrame({ name, eventType, requestHref, catalogHref = "/invitaciones", fullCover = false, children }: { name: string; eventType: string; requestHref?: string; catalogHref?: string; fullCover?: boolean; children: ReactNode }) {
  const bar = useRef<HTMLElement>(null), [waiting, setWaiting] = useState(fullCover);
  useEffect(() => {
    if (!fullCover || !bar.current) return;
    const observer = new IntersectionObserver(([entry]) => setWaiting(entry.intersectionRatio > 0.4), { threshold: [0, 0.4, 1] });
    observer.observe(bar.current);
    return () => observer.disconnect();
  }, [fullCover]);
  return (
    <div className={requestHref ? `${styles.page} ${styles.withChoice}` : styles.page} data-waiting={waiting ? "" : undefined} onClickCapture={keepDemoApart}>
      <aside ref={bar} className={styles.demoBar} aria-label="Información de la demo">
        <div className={styles.demoIdentity}>
          <span className={styles.demoTag}>Demo</span>
          <strong>{name}</strong>
          <span className={styles.demoType}>{eventType}</span>
        </div>
        <p className={styles.demoNote}>Datos ficticios · Confirmación no activa</p>
        <Link href={catalogHref} className={styles.demoBack}>
          <span aria-hidden="true">←</span> Todos los diseños
        </Link>
      </aside>

      {children}

      <div className={styles.returnBar}>
        <p>Diseño {name} · Una propuesta Novi para {eventType}.</p>
        <Link href={catalogHref}>Volver al catálogo</Link>
      </div>
      {requestHref && <Link href={requestHref} className={styles.choose}>Quiero esta</Link>}
    </div>
  );
}
