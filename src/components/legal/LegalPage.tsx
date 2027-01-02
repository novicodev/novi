import type { ReactNode } from "react";
import Link from "next/link";
import { Wordmark } from "@/components/landing/Wordmark";
import styles from "@/app/privacidad/privacy.module.css";

export const SIC_URL = "https://www.sic.gov.co";

const longDate = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Bogota" });

export function LegalPage({ lead, accent, eyebrow, effectiveDate, children }: { lead: string; accent: string; eyebrow: string; effectiveDate: string; children: ReactNode }) {
  return <main className={`landing ${styles.page}`}>
    <header><Link href="/" aria-label="Novi, inicio"><Wordmark /></Link><Link href="/">Volver a Novi</Link></header>
    <article>
      <p className={styles.eyebrow}>{eyebrow}</p>
      <h1>{lead} <em>{accent}</em></h1>
      <p>Vigente desde el {longDate(effectiveDate)}.</p>
      {children}
    </article>
  </main>;
}

export function SicLink({ children = "Superintendencia de Industria y Comercio" }: { children?: ReactNode }) {
  return <a href={SIC_URL} target="_blank" rel="noopener noreferrer">{children}<span className="sr-only"> (en otra pestaña)</span></a>;
}
