"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { buildWhatsAppRsvpUrl } from "@/invitations/kit/rsvp/whatsapp";
import { REPLY_EVENT, type Reply } from "./embroidery/stage";

type RsvpFormProps = { phone: string; message: string; eventName: string; guest: string };

/** Answers by WhatsApp. The links already work before the page is sewn, or without JavaScript. */
export function RsvpForm({ phone, message, eventName, guest }: RsvpFormProps) {
  const [name, setName] = useState(guest);
  const [status, setStatus] = useState("Escribe tu nombre y lo bordo aquí");
  const field = useRef<HTMLInputElement>(null);
  const typing = useRef(0);
  useEffect(() => () => clearTimeout(typing.current), []);

  const clean = name.trim().replace(/\s+/g, " ");
  const link = (text: string) => buildWhatsAppRsvpUrl({ phone, message: text, guestName: clean }) ?? undefined;
  const sew = (reply: Reply) => field.current?.dispatchEvent(new CustomEvent(REPLY_EVENT, { bubbles: true, detail: reply }));
  const type = (value: string) => {
    setName(value);
    clearTimeout(typing.current);
    typing.current = window.setTimeout(() => sew({ name: value.trim(), coming: false }), 350);
  };
  const answer = (event: MouseEvent, coming: boolean) => {
    if (!clean) {
      event.preventDefault();
      setStatus("Primero escribe tu nombre");
      field.current?.focus();
      return;
    }
    clearTimeout(typing.current);
    setStatus(coming ? "¡Te espero! Envía el mensaje en WhatsApp" : "Gracias por avisarme. Envía el mensaje en WhatsApp");
    sew({ name: clean, coming });
  };
  const external = { target: "_blank", rel: "noopener noreferrer" } as const;
  return <>
    <p data-t="status" role="status">{status}</p>
    <input ref={field} data-t="field" type="text" maxLength={40} autoComplete="name" placeholder="Tu nombre" aria-label="Tu nombre" value={name} onChange={(event) => type(event.target.value)} />
    <a data-t="yes" href={link(message)} onClick={(event) => answer(event, true)} {...external}>Sí, ahí estaré</a>
    <a data-t="no" href={link(`No podré asistir a ${eventName}.`)} onClick={(event) => answer(event, false)} {...external}>No podré ir</a>
  </>;
}
