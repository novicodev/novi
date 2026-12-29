"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { sendReply } from "../scenes/reply";
import { SAVED, useNoviRsvp } from "./useNoviRsvp";
import styles from "./NoviRsvp.module.css";

/** Template-owned CSS supplies identity; the Kit shares this bounded composition. `scene` says that a scene of the page answers with the guest. */
export function NoviRsvp({ slug, className, scene = false }: { slug: string; className: string; scene?: boolean }) {
  const params = useSearchParams();
  const values = params.getAll("invitacion");
  const token = values.length === 1 ? values[0] : "";
  return <RsvpResponse key={`${slug}:${token}`} slug={slug} token={token} className={className} scene={scene} />;
}

function RsvpResponse({ slug, token, className, scene }: { slug: string; token: string; className: string; scene: boolean }) {
  const { guest, phase, message, reload, respond } = useNoviRsvp(slug, token);
  const box = useRef<HTMLDivElement>(null), pressed = useRef(false);
  const name = guest?.name, status = guest?.status;
  // The scene plays when the answer is saved, not before. An answer from another day is already played.
  useEffect(() => {
    if (scene && name && status && status !== "pending") sendReply(box.current, { name, coming: status === "confirmed", settled: !pressed.current });
  }, [scene, name, status]);
  const answer = (status: "confirmed" | "declined") => { pressed.current = true; void respond(status); };
  // With a scene there is little room: one line says the answer, and the message is only read aloud.
  const settled = scene && status === "confirmed" ? "Asistencia confirmada. ¡Te esperamos!" : scene && status === "declined" ? `${guest?.cupos === 1 ? "No asistirás" : "No asistirán"}. Gracias por avisarnos.` : "";
  const repeats = settled && (message === SAVED.confirmed || message === SAVED.declined);
  return <div ref={box} data-staged={scene ? "" : undefined} data-answered={status && status !== "pending" ? "" : undefined} className={`${styles.response} ${className}`} data-novi-rsvp aria-busy={phase === "loading" || phase === "saving"}>
    {guest && <>
      <p className={styles.guest} data-long={guest.name.length > 26 ? "" : undefined}>{guest.name}</p>
      <p>Hemos reservado {guest.cupos} {guest.cupos === 1 ? "cupo para ti" : "cupos para ustedes"}.</p>
      <p role="status">{settled ? settled : guest.status === "confirmed" ? "Asistencia confirmada" : guest.status === "declined" ? "No asistirás" : "Tu respuesta está pendiente"}</p>
      <div className={styles.actions}>
        <button type="button" disabled={phase !== "ready" || guest.status === "confirmed"} onClick={() => answer("confirmed")}>Confirmar asistencia</button>
        <button type="button" data-secondary disabled={phase !== "ready" || guest.status === "declined"} onClick={() => answer("declined")}>No podré asistir</button>
      </div>
    </>}
    <p role="status" aria-live="polite" className={styles.message} data-quiet={repeats ? "" : undefined}>
      {phase === "loading" ? "Consultando tu invitación…" : phase === "saving" ? "Guardando tu respuesta…" : phase === "invalid" ? (token ? "No pudimos validar tu invitación personalizada. Revisa tu enlace o vuelve a intentarlo." : "Abre tu enlace personalizado para confirmar tu asistencia.") : phase === "error" ? "No pudimos consultar tu invitación. Inténtalo de nuevo." : message}
    </p>
    {(phase === "error" || (phase === "invalid" && token)) && <button type="button" onClick={() => void reload()}>Volver a intentar</button>}
  </div>;
}
