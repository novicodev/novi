import { Suspense } from "react";
import { guestGreeting } from "@/invitations/kit/guest/greeting";
import { NoviRsvp } from "@/invitations/kit/rsvp/NoviRsvp";
import { NoviSignature } from "@/invitations/kit/signature/NoviSignature";
import { Hero } from "@/invitations/kit/hero/Hero";
import type { CSSProperties } from "react";
import { buildWhatsAppRsvpUrl } from "@/invitations/kit/rsvp/whatsapp";
import { projectNarrative } from "@/invitations/runtime/narrative";
import { renderDetails } from "@/invitations/runtime/contentDetails";
import type { RosaInvitationData } from "./project";
import { rosaCeremonialManifest as manifest } from "./manifest";
import { Countdown } from "./components/Countdown";
import styles from "./Invitation.module.css";

const momentLabels = { ceremony: "Ceremonia", reception: "La celebración", event: "Celebración" };
function datePart(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", ...options }).format(new Date(date));
}
function momentDate(moment: RosaInvitationData["content"]["moments"][number]) {
  return `${moment.date}T${moment.time}:00-05:00`;
}

export default function Invitation({ data }: { data: RosaInvitationData }) {
  const { content, design, capabilities, publicFacts } = data;
  const palette = manifest.palettes[design.palette];
  const fonts = manifest.typography[design.typography];
  const narrative = projectNarrative(content.narrative);
  const hasNarrative = Object.keys(narrative).length > 0;
  const hasWelcome = Boolean(content.hero.hosts || hasNarrative);
  const details = renderDetails(content.details);
  const hero = data.assets.find((asset) => asset.role === "hero");
  if (data.presentation.hero === "split-portrait" && !hero) throw new Error("split-portrait requires a portrait");
  const primary = content.moments.at(-1)!;
  const start = publicFacts.event.startsAt;
  const noviRsvp = Boolean(capabilities.noviRsvp);
  const rsvp = capabilities.whatsappRsvp?.payload;
  const rsvpUrl = rsvp ? buildWhatsAppRsvpUrl({ ...rsvp, guestName: data.guest?.name }) : null;
  let sectionNumber = 0;
  const mark = (label: string) => <p className={styles.mark}><span>{String(++sectionNumber).padStart(2, "0")}</span><span>{label}</span></p>;
  const theme = {
    "--rosa-paper": palette.background, "--rosa-ink": palette.ink, "--rosa-blush": palette.blush, "--rosa-closing": palette.closing,
    "--rosa-script": `"Rosa ${fonts.script}", cursive`, "--rosa-serif": `"Rosa ${fonts.display}", Georgia, serif`,
    "--rosa-sans": '"Rosa DM Sans", Arial, sans-serif', "--rosa-mono": '"Rosa DM Mono", monospace',
  } as CSSProperties;
  return <main className={styles.invitation} style={theme} data-release="rosa-ceremonial@1" data-sequence={design.sequence}>
    <Hero
      {...(data.presentation.hero === "split-portrait"
        ? { variant: "split-portrait" as const, portrait: { src: hero!.src, alt: hero!.alt, focalPoint: design.heroFocalPoint } }
        : { variant: data.presentation.hero })}
      headingId="rosa-title"
      content={{ protagonist: content.hero.protagonist, eyebrow: "Una noche para recordar", kicker: "Mis XV", dateLabel: datePart(start, { weekday: "long", day: "numeric", month: "long", year: "numeric" }), guest: guestGreeting(data), continuation: { href: "#rosa-invitacion", label: "Ver invitación" } }}
      classes={{ root: styles.hero, splitPortrait: styles.withPhoto, portrait: styles.portrait, copy: styles.heroCopy, eyebrow: styles.eyebrow, kicker: styles.kicker, longName: styles.longName, date: styles.heroDate, guest: styles.heroGuest, continuation: styles.scrollLink }}
    />
    {hasWelcome && <section id="rosa-invitacion" className={styles.welcome} data-beat="welcome" aria-labelledby="rosa-welcome">
      {mark("La invitación")}<div className={`${styles.welcomeGrid} ${!hasNarrative ? styles.welcomeSolo : ""}`}><div>
        {content.hero.hosts && <p className={styles.hosts}>{content.hero.hosts}</p>}
        <p className={styles.nameScript}>{content.hero.protagonist}</p><h2 id="rosa-welcome">Una noche<br /><i>para florecer.</i></h2>
      </div>{hasNarrative && <div className={styles.welcomeCopy}>
        {Object.entries(narrative).map(([role, block]) => <div key={role}>{block.heading && <h3>{block.heading}</h3>}{block.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}{block.attribution && <p className={styles.signature}>{block.attribution}</p>}</div>)}
      </div>}</div>
    </section>}
    <section id={hasWelcome ? undefined : "rosa-invitacion"} className={styles.dateReveal} data-beat="date" aria-labelledby="rosa-date">
      <div className={styles.dateCopy}><p className={styles.eyebrow}>Guarda esta fecha</p>
        <h2 id="rosa-date">{datePart(start, { weekday: "long" })}<i>{datePart(start, { day: "numeric" })}</i></h2>
        <p className={styles.month}>{datePart(start, { month: "long", year: "numeric" })}</p>
        <p className={styles.time}><time dateTime={start}>{datePart(start, { hour: "numeric", minute: "2-digit" })}</time> · {publicFacts.event.venue.name}</p>
      </div>{capabilities.countdown && <Countdown target={start} variant={data.presentation.countdown} />}
    </section>
    <section className={styles.timeline} data-beat="moments" aria-labelledby="rosa-moments">
      <div><h2 id="rosa-moments">Una noche<br /><i>para celebrar.</i></h2><p className={styles.timelineMetadata}>{datePart(start, { day: "numeric", month: "long", year: "numeric" })} · {primary.venue.name}</p></div>
      <ol className={styles.timelineList}>{content.moments.map((moment) => <li className={styles.timelineItem} key={moment.kind}>
        <time dateTime={momentDate(moment)}>{datePart(momentDate(moment), { hour: "numeric", minute: "2-digit" })}</time><span className={styles.dot} aria-hidden="true">✦</span>
        <div><h3>{momentLabels[moment.kind]}</h3><p>{moment.venue.name}</p>{moment !== primary && <><p>{moment.venue.address}</p>{moment.venue.map && <a className={styles.lineLink} href={moment.venue.map.href} target="_blank" rel="noopener noreferrer">Cómo llegar a la ceremonia</a>}</>}</div>
      </li>)}</ol>
    </section>
    <section className={styles.venue} data-beat="venue" aria-labelledby="rosa-venue"><div className={styles.venueCopy}>
      {mark("El encuentro")}<h2 id="rosa-venue">{primary.venue.name}</h2><p>{primary.venue.address}</p>
      {primary.venue.map && <a className={styles.lineLink} href={primary.venue.map.href} target="_blank" rel="noopener noreferrer">Cómo llegar <span aria-hidden="true">↗</span></a>}
    </div><div className={styles.venueArt} aria-hidden="true"><span>✦</span><span>Un lugar<br />para celebrar</span></div></section>
    {details.length > 0 && <section className={styles.details} data-beat="details" aria-labelledby="rosa-details">
      {mark("Los detalles")}<h2 id="rosa-details">Para esta<br /><i>ocasión.</i></h2>
      {details.map((detail, index) => <div key={index} className={styles.detail}>
        {detail.kind === "gifts" && <div className={styles.envelope} aria-hidden="true"><span>♡</span></div>}
        <h3>{detail.title}</h3><p>{detail.body}</p>
      </div>)}
    </section>}
    <section className={styles.closing} data-beat="closing" aria-labelledby="rosa-closing">
      <p className={styles.eyebrow}>{rsvpUrl || noviRsvp ? "Confirma tu asistencia" : "Mis XV"}</p>
      <h2 id="rosa-closing">{rsvpUrl || noviRsvp ? <>¿Nos<br /><i>acompañas?</i></> : <>Una noche<br /><i>para recordar.</i></>}</h2>
      {rsvpUrl && <><a className={styles.button} href={rsvpUrl} target="_blank" rel="noopener noreferrer">Confirmar por WhatsApp <span aria-hidden="true">↗</span></a>{rsvp?.deadline && <p>Confirma antes del {datePart(`${rsvp.deadline}T12:00:00-05:00`, { day: "numeric", month: "long" })}</p>}</>}
      {noviRsvp && <><noscript>Activa JavaScript para consultar y confirmar tu invitación personalizada.</noscript><Suspense fallback={<p>Abre tu enlace personalizado para confirmar tu asistencia.</p>}><NoviRsvp slug={publicFacts.event.slug} className={styles.internalRsvp} /></Suspense></>}
      <p className={styles.closingName}>{content.hero.protagonist}</p>
    </section>
    <footer className={styles.footer}>{content.hero.protagonist} · Mis XV{content.footer?.message && <p>{content.footer.message}</p>}{content.footer?.hashtag && <p>{content.footer.hashtag}</p>}<NoviSignature data={data} design="rosa-ceremonial" /></footer>
  </main>;
}
