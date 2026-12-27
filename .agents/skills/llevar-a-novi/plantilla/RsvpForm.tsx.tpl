"use client";

import { useRef, useState, type MouseEvent } from "react";
import { buildWhatsAppRsvpUrl } from "@/invitations/kit/rsvp/whatsapp";
import { REPLY_EVENT, type Reply } from "./stage";

/** Answers by WhatsApp. The links already work without JavaScript. */
export function RsvpForm({ phone, message, eventName, guest }: { phone: string; message: string; eventName: string; guest: string }) {
  const [name, setName] = useState(guest);
  const [status, setStatus] = useState("Escribe tu nombre");
  const field = useRef<HTMLInputElement>(null);
  const clean = name.trim().replace(/\s+/g, " ");
  const link = (text: string) => buildWhatsAppRsvpUrl({ phone, message: text, guestName: clean }) ?? undefined;
  const answer = (event: MouseEvent, coming: boolean) => {
    if (!clean) { event.preventDefault(); setStatus("Primero escribe tu nombre"); field.current?.focus(); return; }
    setStatus(coming ? "¡Te espero! Envía el mensaje en WhatsApp" : "Gracias por avisarme. Envía el mensaje en WhatsApp");
    field.current?.dispatchEvent(new CustomEvent<Reply>(REPLY_EVENT, { bubbles: true, detail: { name: clean, coming } }));
  };
  const external = { target: "_blank", rel: "noopener noreferrer" } as const;
  return <>
    <p data-t="status" role="status">{status}</p>
    <input ref={field} data-t="field" type="text" maxLength={40} autoComplete="name" placeholder="Tu nombre" aria-label="Tu nombre" value={name} onChange={(event) => setName(event.target.value)} />
    <a data-t="yes" href={link(message)} onClick={(event) => answer(event, true)} {...external}>Sí, ahí estaré</a>
    <a data-t="no" href={link(`No podré asistir a ${eventName}.`)} onClick={(event) => answer(event, false)} {...external}>No podré ir</a>
  </>;
}
