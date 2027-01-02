import type { ReactNode } from "react";
import Link from "next/link";
import { PrivacyPreferences } from "@/lib/analytics/AdvertisingConsent";
import { buildContactWhatsAppUrl } from "@/lib/commercial/requestHandoff";
import { fraunces } from "./fonts";
import { Wordmark } from "./Wordmark";
import { SicLink } from "@/components/legal/LegalPage";
import { legalSeller } from "@/lib/legal/seller";
import styles from "./site.module.css";

export const contactUrl = (message?: string) => buildContactWhatsAppUrl(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER, message);

export function WhatsAppLink({ className, message, children }: { className: string; message?: string; children: ReactNode }) {
  const url = contactUrl(message);
  return url ? <a href={url} className={className} target="_blank" rel="noopener noreferrer">{children}<span className="sr-only"> (abre en otra pestaña)</span></a> : null;
}

/** Shared frame of the public brand pages: header, closing contact band and footer. */
export function SiteFrame({ current, closing, children }: { current?: "designs"; closing: ReactNode; children: ReactNode }) {
  const seller = legalSeller();
  return (
    <div className={`landing ${fraunces.variable} ${styles.site}`}>
      <a className={styles.skip} href="#contenido">Saltar al contenido</a>
      <header className={`${styles.container} ${styles.header}`}>
        <Link href="/" aria-label="Novi, inicio"><Wordmark className={styles.logo} /></Link>
        <nav aria-label="Navegación principal" className={styles.nav}>
          <Link href="/invitaciones" aria-current={current === "designs" ? "page" : undefined} className={styles.navLink}>Diseños</Link>
          <Link href="/#precios" className={styles.navLink}>Precios</Link>
          <WhatsAppLink className={styles.navContact}>WhatsApp</WhatsAppLink>
        </nav>
      </header>
      <main id="contenido">{children}</main>
      <section className={styles.closing} aria-labelledby="closing-title">
        <div className={`${styles.container} ${styles.closingInner}`}>
          <h2 id="closing-title">{closing}</h2>
          <WhatsAppLink className={styles.buttonLight}>Escribir por WhatsApp</WhatsAppLink>
        </div>
      </section>
      <footer className={`${styles.container} ${styles.footer}`}>
        <Wordmark className={styles.footerLogo} />
        {seller ? <p data-nosnippet="">Novi · NIT {seller.nit} · {seller.city}</p> : <p>Invitaciones digitales, Colombia</p>}
        <div><Link href="/privacidad">Privacidad</Link>{seller && <Link href="/condiciones">Condiciones</Link>}<PrivacyPreferences />{seller && <SicLink>Superintendencia de Industria y Comercio</SicLink>}</div>
      </footer>
    </div>
  );
}
