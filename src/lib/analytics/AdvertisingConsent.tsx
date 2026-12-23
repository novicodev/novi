"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { advertisingChoice, advertisingProblem, advertisingSaving, advertisingReady, chooseAdvertising, PREFERENCES_EVENT, refreshAdvertising, subscribeAdvertising } from "./advertising-choice";
import styles from "./advertisingConsent.module.css";

export function PrivacyPreferences() {
  return <button type="button" className={styles.preferences} onClick={(event) => {
    window.dispatchEvent(new CustomEvent(PREFERENCES_EVENT, { detail: event.currentTarget }));
  }}>Preferencias de privacidad</button>;
}
export function PrivacyFooter() {
  const pathname = usePathname();
  if (pathname === "/" || pathname === "/invitaciones" || (!publicAnalyticsPath(pathname) && pathname !== "/privacidad")) return null;
  return <footer className="flex flex-wrap justify-center gap-6 border-t px-4 py-4 text-sm"><Link href="/privacidad" className="inline-flex min-h-11 items-center underline underline-offset-4">Privacidad</Link><PrivacyPreferences /></footer>;
}

export function AdvertisingConsent() {
  const pathname = usePathname();
  const choice = useSyncExternalStore(subscribeAdvertising, advertisingChoice, () => null);
  const ready = useSyncExternalStore(subscribeAdvertising, advertisingReady, () => false);
  const [open, setOpen] = useState(false);
  const busy = useSyncExternalStore(subscribeAdvertising, advertisingSaving, () => false);
  const error = useSyncExternalStore(subscribeAdvertising, advertisingProblem, () => null);
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const show = (event: Event) => {
      trigger.current = (event as CustomEvent<HTMLElement>).detail;
      setOpen(true);
    };
    window.addEventListener(PREFERENCES_EVENT, show);
    return () => window.removeEventListener(PREFERENCES_EVENT, show);
  }, []);
  useEffect(() => { if (open) title.current?.focus(); }, [open]);
  const visible = publicAnalyticsPath(pathname) || pathname === "/privacidad";
  useEffect(() => { if (visible) void refreshAdvertising(); }, [visible, pathname]);
  if (!visible || (!open && (!ready || (choice && !error)))) return null;
  const close = () => { setOpen(false); trigger.current?.focus(); };
  const choose = async (value: "granted" | "denied") => {
    setOpen(true);
    try { await chooseAdvertising(value); close(); }
    catch { /* The shared store keeps the panel error visible across navigation. */ }
  };
  return <aside className={`landing ${styles.panel}`} aria-labelledby="advertising-title" aria-describedby="advertising-description" aria-busy={busy}>
    <h2 id="advertising-title" ref={title} tabIndex={-1}>¿Nos permites medir nuestros anuncios?</h2>
    <p id="advertising-description">Usamos herramientas de Meta para saber cómo funcionan nuestros anuncios. Si aceptas, compartiremos algunos datos de tu actividad en Novi. Puedes cambiar tu elección cuando quieras.</p>
    <div className={styles.actions}>
      <Button type="button" variant="outline" size="lg" className="min-h-11 flex-1" disabled={busy} onClick={() => void choose("denied")}>Rechazar</Button>
      <Button type="button" variant="outline" size="lg" className="min-h-11 flex-1" disabled={busy} onClick={() => void choose("granted")}>Aceptar</Button>
    </div>
    <div className={styles.links}>
      <Link href="/privacidad">Más información sobre tus datos</Link>
      {open && choice && <button type="button" onClick={close} disabled={busy}>Volver</button>}
    </div>
    {error && <p role="alert">{error === "save" ? "No pudimos guardar tu elección. La medición en este navegador está detenida. Vuelve a intentarlo para actualizar también el servidor." : "No pudimos consultar tu elección. La medición está detenida. Puedes volver a elegir para guardarla en el servidor."}</p>}
  </aside>;
}
export function publicAnalyticsPath(path: string) {
  return path === "/" || path === "/request" || path === "/invitaciones" || path.startsWith("/invitaciones/");
}
