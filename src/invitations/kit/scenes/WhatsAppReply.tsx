"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { buildWhatsAppRsvpUrl } from "../rsvp/whatsapp";
import { isStaged, sendReply } from "./reply";

/** What the form says; each design writes it in its own voice. */
export type ReplyCopy = { ask: string; missing: string; coming: string; declined: string; yes: string; no: string };
type Answer = { name: string; coming: boolean };

/** What the scene plays before WhatsApp opens, in milliseconds. A "no" only says thanks. */
const SHOW = 2200, BRIEF = 900;
const storeKey = () => `novi:respuesta:${location.pathname}`;
function readAnswer(): Answer | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storeKey()) ?? "null");
    return typeof saved?.name === "string" && saved.name && typeof saved.coming === "boolean" ? { name: saved.name, coming: saved.coming } : null;
  } catch { return null; }
}
function saveAnswer(answer: Answer | null) {
  try { if (answer) sessionStorage.setItem(storeKey(), JSON.stringify(answer)); else sessionStorage.removeItem(storeKey()); } catch { /* Private browsing: it is only not remembered. */ }
}

/**
 * Answers by WhatsApp and tells the scene who is coming. The links already work
 * without JavaScript. With a scene on screen, it plays first and WhatsApp opens
 * after it. On a phone it opens in the same tab, because a new one opened by a
 * timer is blocked by Safari; on a computer, in a new one. If the browser does
 * not open it, the button to do it by hand is there from the start.
 */
export function WhatsAppReply({ phone, message, eventName, guest, copy, show = SHOW, typing = false, ending }: {
  phone: string; message: string; eventName: string; guest: string; copy: ReplyCopy;
  /** How long the scene of this design takes to answer. */
  show?: number;
  /** The scene also writes the name while it is typed. */
  typing?: boolean;
  /** For a design whose scene covers the form when it ends: its own button to open WhatsApp and to answer again. */
  ending?: { send: string; again: string };
}) {
  const [name, setName] = useState(guest), [answer, setAnswer] = useState<Answer | null>(null), [missing, setMissing] = useState(false), [covered, setCovered] = useState(false);
  const field = useRef<HTMLInputElement>(null), opening = useRef(0), writing = useRef(0);
  const clean = name.trim().replace(/\s+/g, " ");
  const link = (coming: boolean, who = clean) => buildWhatsAppRsvpUrl({ phone, message: coming ? message : `No podré asistir a ${eventName}.`, guestName: who }) ?? undefined;
  const stop = () => { clearTimeout(opening.current); clearTimeout(writing.current); };

  useEffect(() => {
    // Back from WhatsApp, the answer is still there and the scene does not play again.
    const start = window.setTimeout(() => {
      const saved = readAnswer();
      if (!saved) return;
      setName(saved.name); setAnswer(saved); setCovered(isStaged(field.current));
      sendReply(field.current, { ...saved, settled: true });
    });
    return () => { clearTimeout(start); clearTimeout(opening.current); clearTimeout(writing.current); };
  }, []);

  const type = (value: string) => {
    setName(value); setMissing(false); stop();
    if (typing) writing.current = window.setTimeout(() => sendReply(field.current, { name: value.trim(), coming: false }), 350);
  };
  const respond = (event: MouseEvent, coming: boolean) => {
    if (!clean) { event.preventDefault(); setMissing(true); field.current?.focus(); return; }
    stop();
    const next = { name: clean, coming }, staged = isStaged(field.current), href = link(coming);
    setMissing(false); setAnswer(next); setCovered(staged); saveAnswer(next);
    sendReply(field.current, next);
    // Without a scene to wait for, or opening it in a new tab on purpose, the link does its work.
    if (!href || !staged || event.metaKey || event.ctrlKey || event.shiftKey || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    event.preventDefault();
    opening.current = window.setTimeout(() => {
      if (matchMedia("(pointer: coarse)").matches) location.assign(href);
      else { const tab = window.open(href, "_blank"); if (tab) tab.opener = null; }
    }, coming ? show : BRIEF);
  };
  const again = () => { stop(); setAnswer(null); saveAnswer(null); };

  const external = { target: "_blank", rel: "noopener noreferrer" } as const;
  /** Once answered, the same two buttons open WhatsApp and change the answer, unless the scene covers them. */
  const done = answer && !(ending && covered) ? answer : null;
  return <>
    <p data-t="status" role="status">{missing ? copy.missing : answer ? (answer.coming ? copy.coming : copy.declined) : guest ? "Ya tenemos tu nombre, solo falta tu respuesta" : copy.ask}</p>
    <input ref={field} data-t="field" type="text" maxLength={40} autoComplete="name" placeholder="Tu nombre" aria-label="Tu nombre" value={name} readOnly={Boolean(answer)} onChange={(event) => type(event.target.value)} />
    {done
      ? <a key="yes" data-t="yes" href={link(done.coming, done.name)} onClick={stop} {...external}>Abrir WhatsApp</a>
      : <a key="yes" data-t="yes" href={link(true)} onClick={(event) => respond(event, true)} {...external}>{copy.yes}</a>}
    <a data-t="no" href={link(false)} aria-label={done ? "Cambiar mi respuesta" : undefined} onClick={(event) => { if (done) { event.preventDefault(); again(); } else respond(event, false); }} {...external}>{done ? "Cambiar" : copy.no}</a>
    {ending && <>
      <a data-t="send" data-ending="" href={answer ? link(answer.coming, answer.name) : undefined} onClick={stop} {...external}>{ending.send}</a>
      <button type="button" data-t="again" data-ending="" onClick={again}>{ending.again}</button>
    </>}
  </>;
}
