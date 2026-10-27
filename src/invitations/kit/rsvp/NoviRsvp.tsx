"use client";

import { useSearchParams } from "next/navigation";
import { useNoviRsvp } from "./useNoviRsvp";
import styles from "./NoviRsvp.module.css";

/** Template-owned CSS supplies identity; the Kit shares this bounded composition. */
export function NoviRsvp({ slug, className }: { slug: string; className: string }) {
  const params = useSearchParams();
  const values = params.getAll("invitacion");
  const token = values.length === 1 ? values[0] : "";
  return <RsvpResponse key={`${slug}:${token}`} slug={slug} token={token} className={className} />;
}

function RsvpResponse({ slug, token, className }: { slug: string; token: string; className: string }) {
  const { guest, phase, message, reload, respond } = useNoviRsvp(slug, token);
  return <div className={`${styles.response} ${className}`} data-novi-rsvp aria-busy={phase === "loading" || phase === "saving"}>
    {guest && <>
      <p className={styles.guest}>{guest.name}</p>
      <p>Hemos reservado {guest.cupos} {guest.cupos === 1 ? "cupo para ti" : "cupos para ustedes"}.</p>
      <p role="status">{guest.status === "confirmed" ? "Asistencia confirmada" : guest.status === "declined" ? "No asistirás" : "Tu respuesta está pendiente"}</p>
      <div className={styles.actions}>
        <button type="button" disabled={phase !== "ready" || guest.status === "confirmed"} onClick={() => void respond("confirmed")}>Confirmar asistencia</button>
        <button type="button" data-secondary disabled={phase !== "ready" || guest.status === "declined"} onClick={() => void respond("declined")}>No podré asistir</button>
      </div>
    </>}
    <p role="status" aria-live="polite" className={styles.message}>
      {phase === "loading" ? "Consultando tu invitación…" : phase === "saving" ? "Guardando tu respuesta…" : phase === "invalid" ? (token ? "No pudimos validar tu invitación personalizada. Revisa tu enlace o vuelve a intentarlo." : "Abre tu enlace personalizado para confirmar tu asistencia.") : phase === "error" ? "No pudimos consultar tu invitación. Inténtalo de nuevo." : message}
    </p>
    {(phase === "error" || (phase === "invalid" && token)) && <button type="button" onClick={() => void reload()}>Volver a intentar</button>}
  </div>;
}
