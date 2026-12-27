"use client";

import { useRef, useState, type MouseEvent } from "react";
import { buildWhatsAppRsvpUrl } from "../rsvp/whatsapp";
import { REPLY_EVENT, type Reply } from "./stage";

/** What the form says; each design writes it in its own voice. */
export type ReplyCopy = { ask: string; missing: string; coming: string; declined: string; yes: string; no: string };

/** Answers by WhatsApp and tells the scene who is coming. The links already work without JavaScript. */
export function WhatsAppReply({ phone, message, eventName, guest, copy }: { phone: string; message: string; eventName: string; guest: string; copy: ReplyCopy }) {
  const [name, setName] = useState(guest);
  const [status, setStatus] = useState(copy.ask);
  const field = useRef<HTMLInputElement>(null);
  const clean = name.trim().replace(/\s+/g, " ");
  const link = (text: string) => buildWhatsAppRsvpUrl({ phone, message: text, guestName: clean }) ?? undefined;
  const answer = (event: MouseEvent, coming: boolean) => {
    if (!clean) { event.preventDefault(); setStatus(copy.missing); field.current?.focus(); return; }
    setStatus(coming ? copy.coming : copy.declined);
    field.current?.dispatchEvent(new CustomEvent<Reply>(REPLY_EVENT, { bubbles: true, detail: { name: clean, coming } }));
  };
  const external = { target: "_blank", rel: "noopener noreferrer" } as const;
  return <>
    <p data-t="status" role="status">{status}</p>
    <input ref={field} data-t="field" type="text" maxLength={40} autoComplete="name" placeholder="Tu nombre" aria-label="Tu nombre" value={name} onChange={(event) => setName(event.target.value)} />
    <a data-t="yes" href={link(message)} onClick={(event) => answer(event, true)} {...external}>{copy.yes}</a>
    <a data-t="no" href={link(`No podré asistir a ${eventName}.`)} onClick={(event) => answer(event, false)} {...external}>{copy.no}</a>
  </>;
}
