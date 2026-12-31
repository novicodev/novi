/* eslint-disable @next/next/no-img-element -- Signed and opaque runtime URLs must be used directly. */
import { CoverReveal } from "./CoverReveal";
import { Suspense, type CSSProperties } from "react";
import { Countdown } from "@/invitations/kit/countdown/Countdown";
import { guestGreeting } from "@/invitations/kit/guest/greeting";
import { NoviRsvp } from "@/invitations/kit/rsvp/NoviRsvp";
import { isSigned } from "@/invitations/kit/signature/signature";
import { NoviSignature } from "@/invitations/kit/signature/NoviSignature";
import { buildWhatsAppRsvpUrl } from "@/invitations/kit/rsvp/whatsapp";
import { projectNarrative } from "@/invitations/runtime/narrative";
import { renderDetails } from "@/invitations/runtime/contentDetails";
import type { VinoEditorialInvitationData } from "./project";
import s from "./Invitation.module.css";

export type VinoEditorialData = Pick<VinoEditorialInvitationData, "content" | "publicFacts" | "capabilities" | "assets" | "guest"> & {
  design: Pick<VinoEditorialInvitationData["design"], "heroFocalPoint">;
};

function format(value: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", ...options }).format(new Date(value)).replace(/\s/g, " ");
}
const hour = (value: string) => format(value, { hour: "numeric", minute: "2-digit" });
const external = { target: "_blank", rel: "noopener noreferrer" } as const;

// Conservative advance widths in em measured on the local Italianno face.
function nameStyle(name: string) {
  const width = (word: string) => Array.from(word.normalize("NFD").replace(/\p{M}/gu, "")).reduce((sum, glyph) => {
    if (/[A-Z]/.test(glyph)) return sum + (glyph === "J" ? .22 : /[AHMNW]/.test(glyph) ? .9 : /[IJST]/.test(glyph) ? .46 : .64);
    return sum + (/[mw]/.test(glyph) ? .52 : /[ijltf]/.test(glyph) ? .22 : /[unyk]/.test(glyph) ? .39 : /[a-z]/.test(glyph) ? .30 : 1);
  }, 0);
  const words = name.trim().split(/\s+/);
  const line = name.length <= 10 ? words.reduce((sum, word) => sum + width(word) + .15, -.15) : Math.max(...words.map(width));
  return { "--fit": `${100 / (line + .24)}cqi` } as CSSProperties;
}

export default function Invitation({ data, preview = false }: { data: VinoEditorialData; preview?: boolean }) {
  const { content, publicFacts: { event }, capabilities, guest } = data;
  const { hero: { protagonist: name, hosts }, transport, footer, details } = content;
  const blocks = Object.entries(projectNarrative(content.narrative));
  const welcome = Boolean(hosts || blocks.length);
  const portrait = data.assets.find(asset => asset.role === "hero");
  const start = event.startsAt;
  const weekday = format(start, { weekday: "long" });
  const day = format(start, { day: "numeric" });
  const monthYear = format(start, { month: "long" }) + " · " + format(start, { year: "numeric" });
  const { gifts, ...attire } = details;
  const notes = renderDetails(attire);
  const novi = capabilities.noviRsvp, greeting = guestGreeting(data);
  const whatsapp = !novi && capabilities.whatsappRsvp?.payload;
  const url = whatsapp && buildWhatsAppRsvpUrl({ ...whatsapp, guestName: guest?.name });

  return <div className={s.paper}><main className={s.page} data-release="vino-editorial@1">
    <CoverReveal />
    <section className={s.cover}>
      {[1, 2, 3, 4].map(n => <span className={s.star} key={n} aria-hidden="true">✦</span>)}
      <div className={s.copy}>
        <p className={s.label}>Una celebración para recordar</p>
        <p className={s.kicker}>Mis XV</p>
        <h1 style={nameStyle(name)} data-long={name.length > 10 || undefined}>{name}</h1>
        <p className={s.stamp}>{weekday} · {day} {monthYear}</p>
        {greeting && <p className={s.guest}>{greeting}</p>}
        <a href="#celebracion">Descubre la invitación <span aria-hidden="true">↓</span></a>
      </div>
    </section>
    {welcome && <section data-reveal id="celebracion" className={s.opening}>
      <div className={s.chapter}><span>01</span>El comienzo</div>
      <div className={s.columns}>
        <div>
          {hosts && <><p className={s.hosts}>{hosts}</p><p className={s.invite}>te invita a celebrar<br />sus XV años</p></>}
          <p style={nameStyle(name)} className={s.name}>{name}</p>
          <h2>Una nueva etapa<br /><i>comienza.</i></h2>
        </div>
        {blocks.map(([role, block]) => <div className={s.message} key={role}>
          {block.heading && <h3>{block.heading}</h3>}
          {block.paragraphs.map((text, index) => <p key={index}>{text}</p>)}
          {block.attribution && <p>{block.attribution}</p>}
        </div>)}
      </div>
    </section>}
    <section data-reveal id={welcome ? undefined : "celebracion"} className={s.date}>
      <div><p className={s.label}>Reserva este momento</p>
        <h2>{weekday}<i>{day}</i></h2>
        <p className={s.month}>{monthYear}</p><time dateTime={start}>{hour(start)}</time>
      </div>
      {capabilities.countdown && <Countdown target={start} variant="classic" className={s.clock} />}
    </section>
    {portrait && <figure data-reveal className={s.portrait}><img src={portrait.src} alt={portrait.alt} style={{ objectPosition: data.design.heroFocalPoint }} loading="lazy" /></figure>}
    <div data-reveal className={s.details}>
      <section className={s.venue}>
        <span aria-hidden="true">⌖</span><p className={s.label}>Dónde</p><h2>Ubicación</h2>
        {content.moments.map(({ kind, date, time, venue }) => <div key={kind}>
          <p>{venue.name}<br />{venue.address}</p>
          <p>{kind === "ceremony" ? "Ceremonia" : "Recepción"} · {hour(date + "T" + time + ":00-05:00")}</p>
          {venue.map && <a className={s.button} href={venue.map.href} {...external}>Cómo llegar ↗</a>}
        </div>)}
      </section>
      {transport && <section className={s.venue}>
        <h2>Transporte</h2><p>{transport.meetingPoint.name}</p>
        {transport.meetingPoint.address && <p>{transport.meetingPoint.address}</p>}
        <p>Salida · {format(transport.departureAt, { dateStyle: "long" })} · {hour(transport.departureAt)}</p>
        {transport.instructions && <p>{transport.instructions}</p>}
        <a className={s.button} href={transport.meetingPoint.mapsUrl} {...external}>Punto de encuentro ↗</a>
      </section>}
      {notes.length > 0 && <section className={s.attire}>
        <span aria-hidden="true">✦</span><p className={s.label}>Una atmósfera especial</p>
        <h2>El carácter<br /><i>de la noche.</i></h2>
        {notes.map(note => <p key={note.title}>{note.title}<br />{note.body}</p>)}
        {!!attire.reservedColors?.tokens.length && <div className={s.colors} aria-hidden="true">
          {attire.reservedColors.tokens.map(color => <span key={color} style={{ backgroundColor: color }} />)}
        </div>}
      </section>}
    </div>
    {gifts && <section data-reveal className={s.gifts}>
      <div className={s.envelope} aria-hidden="true">♡</div>
      <p className={s.label}>Regalos</p><h2>Una noche<br /><i>que perdura.</i></h2>
      <p>{renderDetails({ gifts })[0].body}</p>
    </section>}
    {(url || novi) && <section data-reveal className={s.rsvp}>
      <p className={s.label}>Confirma tu asistencia</p><h2>¿Nos<br /><i>acompañas?</i></h2>
      <p>Tu compañía hace especial esta celebración.</p>
      {whatsapp && whatsapp.deadline && <p>Confirma antes del {format(whatsapp.deadline + "T12:00:00-05:00", { dateStyle: "long" })}.</p>}
      {url && (preview ? <details><summary className={s.button}>Confirmar por WhatsApp ↗</summary>{whatsapp.message} (Simulación)</details>
        : <a className={s.button} href={url} {...external}>Confirmar por WhatsApp ↗</a>)}
      {novi && <><noscript>Activa JavaScript para confirmar.</noscript>
        <Suspense fallback={<p>Abre tu enlace personalizado para confirmar.</p>}><NoviRsvp slug={event.slug} className={s.response} /></Suspense></>}
    </section>}
    {(footer?.message || footer?.hashtag || isSigned(data)) && <footer>{footer?.message && <p>{footer.message}</p>}{footer?.hashtag && <p>{footer.hashtag}</p>}<NoviSignature data={data} design="vino-editorial" /></footer>}
  </main></div>;
}
