import { Suspense } from "react";
import { guestGreeting } from "@/invitations/kit/guest/greeting";
import { NoviRsvp } from "@/invitations/kit/rsvp/NoviRsvp";
import { NoviSignature } from "@/invitations/kit/signature/NoviSignature";
/* eslint-disable @next/next/no-img-element -- signed preview and opaque public media */
import { Hero } from "@/invitations/kit/hero/Hero";
import { buildWhatsAppRsvpUrl } from "@/invitations/kit/rsvp/whatsapp";
import { Reveal } from "@/invitations/kit/motion/Reveal";
import { projectNarrative } from "@/invitations/runtime/narrative";
import { renderDetails } from "@/invitations/runtime/contentDetails";
import type { XvRomanticoInvitationData } from "./project";
import { Countdown } from "./components/Countdown";
import { xvRomanticoManifest } from "./manifest";
import styles from "./Invitation.module.css";

function datePart(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", ...options }).format(new Date(date));
}
export default function Invitation({ data }: { data: XvRomanticoInvitationData }) {
  const { content, publicFacts, capabilities } = data;
  const start = publicFacts.event.startsAt;
  const narrative = projectNarrative(content.narrative);
  const welcome = Boolean(content.hero.hosts || Object.keys(narrative).length);
  const photo = data.assets.find((asset) => asset.role === "hero");
  const reception = content.moments.at(-1)!;
  const transport = content.transport;
  const details = renderDetails(content.details);
  const noviRsvp = Boolean(capabilities.noviRsvp);
  const rsvp = capabilities.whatsappRsvp?.payload;
  const rsvpUrl = rsvp ? buildWhatsAppRsvpUrl({ ...rsvp, guestName: data.guest?.name }) : null;
  return <main className={styles.invitation} data-release="xv-romantico@1">
    <Reveal />
    <Hero
      variant={data.presentation.hero}
      headingId="romantico-title"
      content={{ protagonist: content.hero.protagonist, kicker: "Mis XV años", dateLabel: datePart(start, { day: "numeric", month: "long", year: "numeric" }), guest: guestGreeting(data), continuation: { href: "#romantico-invitacion", label: "Abrir invitación" } }}
      classes={{ root: styles.hero, copy: styles.heroCopy, kicker: styles.kicker, longName: styles.longName, date: styles.heroDate, guest: styles.heroGuest, continuation: styles.scrollLink }}
      decoration={<img className={styles.floral} src={xvRomanticoManifest.artwork.source} alt="" width={1024} height={1280} fetchPriority="high" />}
    />
    {welcome && <section id="romantico-invitacion" className={styles.welcome} data-beat="welcome" data-reveal aria-labelledby="romantico-welcome">
      <p className={styles.mark}><span>01</span><span>La invitación</span></p>
      <div className={styles.welcomeGrid}><div><h2 id="romantico-welcome">Un capítulo<br /><i>muy especial</i></h2>{content.hero.hosts && <p>{content.hero.hosts}</p>}</div>
        {Object.keys(narrative).length > 0 && <div className={styles.welcomeCopy}>{Object.entries(narrative).map(([role, block]) => <div key={role}>
          {block.heading && <h3>{block.heading}</h3>}{block.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        </div>)}</div>}
      </div>
    </section>}
    <section id={welcome ? undefined : "romantico-invitacion"} className={styles.dateReveal} data-beat="date" data-reveal aria-labelledby="romantico-date">
      <div className={styles.dateCopy}><p className={styles.eyebrow}>Guarda esta fecha</p>
        <h2 id="romantico-date"><span>{datePart(start, { weekday: "long" })}</span><i>{datePart(start, { day: "numeric" })}</i></h2>
        <p className={styles.month}>{datePart(start, { month: "long", year: "numeric" })}</p>
        <p className={styles.time}><time dateTime={start}>{datePart(start, { hour: "numeric", minute: "2-digit" })}</time></p>
      </div>{capabilities.countdown && <div className={styles.countdownWrap}><p>La cuenta regresiva para nuestro encuentro.</p><Countdown target={start} variant={data.presentation.countdown} /></div>}
    </section>
    {photo && <figure className={styles.portrait} data-beat="portrait"><img src={photo.src} alt={photo.alt} width={820} height={1000} style={{ objectPosition: data.design.heroFocalPoint }} loading="lazy" decoding="async" /><figcaption>{content.hero.protagonist} · Mis XV</figcaption></figure>}
    <section className={styles.venue} data-beat="venue" data-reveal aria-labelledby="romantico-venue">
      <p className={styles.eyebrow}>La celebración</p><h2 id="romantico-venue">{reception.venue.name}</h2><p>{reception.venue.address}</p>
      <p><time dateTime={`${reception.date}T${reception.time}:00-05:00`}>{datePart(`${reception.date}T${reception.time}:00-05:00`, { hour: "numeric", minute: "2-digit" })}</time></p>
      {reception.venue.map && <a className={styles.lineLink} href={reception.venue.map.href} target="_blank" rel="noopener noreferrer">Cómo llegar <span aria-hidden="true">↗</span></a>}
      {content.moments.length > 1 && <div className={styles.ceremony}><h3>Ceremonia</h3><p>{content.moments[0].venue.name} · {content.moments[0].venue.address}</p><p>{content.moments[0].time}</p>{content.moments[0].venue.map && <a className={styles.lineLink} href={content.moments[0].venue.map.href} target="_blank" rel="noopener noreferrer">Cómo llegar a la ceremonia</a>}</div>}
    </section>
    {transport && <section className={styles.transport} data-beat="transport" data-reveal aria-labelledby="romantico-transport">
      <p className={styles.eyebrow}>Transporte</p><h2 id="romantico-transport">Viajemos <i>juntos</i></h2>
      <ol className={styles.route}>
        <li><span aria-hidden="true">♡</span><div><p className={styles.eyebrow}>Punto de encuentro</p><h3>{transport.meetingPoint.name}</h3>{transport.meetingPoint.address && <p>{transport.meetingPoint.address}</p>}<a href={transport.meetingPoint.mapsUrl} target="_blank" rel="noopener noreferrer">Ver punto en Google Maps <span aria-hidden="true">↗</span></a></div></li>
        <li><span aria-hidden="true">↓</span><div><p className={styles.eyebrow}>Salida</p><time dateTime={transport.departureAt}>{datePart(transport.departureAt, { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}</time></div></li>
        <li><span aria-hidden="true">♡</span><div><p className={styles.eyebrow}>Destino</p><h3>{reception.venue.name}</h3></div></li>
      </ol>{transport.instructions && <p className={styles.transportNote}>{transport.instructions}</p>}
    </section>}
    {details.map((detail, index) => <section key={index} className={detail.kind === "gifts" ? styles.gifts : detail.kind === "dress-code" ? styles.dress : styles.note} data-beat={detail.kind} data-reveal aria-labelledby={`romantico-detail-${index}`}>
      {detail.kind === "gifts" && <div className={styles.envelope} aria-hidden="true"><span>♡</span></div>}
      <h2 id={`romantico-detail-${index}`}>{detail.kind === "gifts" && content.details.gifts?.mode === "cash_envelopes" ? <>Lluvia de <i>sobres</i></> : detail.title}</h2><p>{detail.body}</p>
    </section>)}
    {(rsvpUrl || noviRsvp) && <section className={styles.rsvp} data-beat="rsvp" data-reveal aria-labelledby="romantico-rsvp">
      <p className={styles.eyebrow}>Confirma tu asistencia</p><h2 id="romantico-rsvp">¿Me <i>acompañas?</i></h2>
      {rsvpUrl && <a className={styles.button} href={rsvpUrl} target="_blank" rel="noopener noreferrer">Confirmar por WhatsApp <span aria-hidden="true">↗</span></a>}
      {noviRsvp && <><noscript>Activa JavaScript para consultar y confirmar tu invitación personalizada.</noscript><Suspense fallback={<p>Abre tu enlace personalizado para confirmar tu asistencia.</p>}><NoviRsvp slug={publicFacts.event.slug} className={styles.internalRsvp} /></Suspense></>}
      {rsvp?.deadline && <p>Confirma antes del {datePart(`${rsvp.deadline}T12:00:00-05:00`, { day: "numeric", month: "long" })}</p>}
    </section>}
    <section className={styles.closing} data-beat="closing" aria-label="Despedida"><span aria-hidden="true">❦</span><p className={styles.closingName}>{content.hero.protagonist}</p>{content.footer?.message && <p>{content.footer.message}</p>}</section>
    <footer className={styles.footer}>{content.hero.protagonist} · Mis XV · {datePart(start, { day: "numeric", month: "numeric", year: "numeric" })}{content.footer?.hashtag && <p>{content.footer.hashtag}</p>}<NoviSignature data={data} design="xv-romantico" /></footer>
  </main>;
}
