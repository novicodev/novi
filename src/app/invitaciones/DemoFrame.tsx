"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";
import styles from "./DemoFrame.module.css";

/** Demo data is fictitious, so its confirmation must not write to a real number. */
function keepRsvpInert(event: MouseEvent) {
  if ((event.target as Element).closest('a[href^="https://wa.me/"]')) event.preventDefault();
}

/** Frame shared by the demos this app renders itself. */
export function DemoFrame({ name, eventType, requestHref, children }: { name: string; eventType: string; requestHref?: string; children: ReactNode }) {
  return (
    <div className={requestHref ? `${styles.page} ${styles.withChoice}` : styles.page} onClickCapture={keepRsvpInert}>
      <aside className={styles.demoBar} aria-label="Información de la demo">
        <div className={styles.demoIdentity}>
          <span className={styles.demoTag}>Demo</span>
          <strong>{name}</strong>
          <span className={styles.demoType}>{eventType}</span>
        </div>
        <p className={styles.demoNote}>Datos ficticios · Confirmación no activa</p>
        <Link href="/invitaciones" className={styles.demoBack}>
          <span aria-hidden="true">←</span> Todos los diseños
        </Link>
      </aside>

      {children}

      <div className={styles.returnBar}>
        <p>Diseño {name} · Una propuesta Novi para {eventType}.</p>
        <Link href="/invitaciones">Volver al catálogo</Link>
      </div>
      {requestHref && <Link href={requestHref} className={styles.choose}>Quiero esta</Link>}
    </div>
  );
}
