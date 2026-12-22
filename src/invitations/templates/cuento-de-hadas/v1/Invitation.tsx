/* eslint-disable @next/next/no-img-element -- the opening art is placed and scaled by the scroll scene */
import { Suspense, type CSSProperties } from "react";
import { Countdown } from "@/invitations/kit/countdown/Countdown";
import { NoviRsvp } from "@/invitations/kit/rsvp/NoviRsvp";
import { buildWhatsAppRsvpUrl } from "@/invitations/kit/rsvp/whatsapp";
import { renderDetails } from "@/invitations/runtime/contentDetails";
import { projectNarrative } from "@/invitations/runtime/narrative";
import type { XvRomanticoInvitationData } from "@/invitations/templates/xv-romantico/v1/project";
import { frameArtwork, type StoryArtwork } from "./artwork";
import { Butterfly, LitParagraph, StoryClock } from "./components";
import styles from "./Invitation.module.css";
import { readClock } from "./storyTime";

/** Same facts the onboarding already produces for XV; this design adds no fields. */
export type CuentoDeHadasData = Pick<XvRomanticoInvitationData, "content" | "publicFacts" | "capabilities" | "assets" | "guest">;

const TIME_ZONE = "America/Bogota";
function datePart(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("es-CO", { timeZone: TIME_ZONE, ...options }).format(new Date(date)).replace(/\s/g, " ");
}
const hourOf = (date: string) => datePart(date, { hour: "numeric", minute: "2-digit" });
const external = { target: "_blank", rel: "noopener noreferrer" } as const;

export default function Invitation({ data, artwork }: { data: CuentoDeHadasData; artwork: StoryArtwork }) {
  const { content, publicFacts, capabilities } = data;
  const name = content.hero.protagonist;
  const start = publicFacts.event.startsAt;
  const clock = readClock(start, TIME_ZONE);
  const narrative = Object.entries(projectNarrative(content.narrative));
  const portrait = data.assets.find((asset) => asset.role === "hero");
  const reception = content.moments.at(-1)!;
  const ceremony = content.moments.length > 1 ? content.moments[0] : null;
  const { transport } = content;
  const details = renderDetails(content.details);
  const noviRsvp = Boolean(capabilities.noviRsvp);
  const rsvp = capabilities.whatsappRsvp?.payload;
  const rsvpUrl = rsvp ? buildWhatsAppRsvpUrl({ ...rsvp, guestName: data.guest?.name }) : null;
  const door = { "--door-x": `${artwork.door.x * 100}%`, "--door-y": `${artwork.door.y * 100}%`, "--art-ratio": artwork.width / artwork.height } as CSSProperties;
  const windowFor = { "dress-code": artwork.windows.dressCode, gifts: artwork.windows.gifts, note: artwork.windows.note };

  return <main className={styles.invitation} data-template="cuento-de-hadas@1">
    <section className={styles.cover} data-beat="hero" aria-labelledby="cuento-title" style={door}>
      <div className={styles.stage}>
        <div className={styles.backdrop} style={{ backgroundImage: `url("${artwork.src}")` }} />
        <div className={styles.art}><img src={artwork.src} alt={artwork.alt} width={artwork.width} height={artwork.height} fetchPriority="high" /><i className={styles.doorLight} /></div>
        <div className={styles.dusk} /><div className={styles.veil} />
        <div className={styles.flock}>
          <Butterfly tone="gold" x={14} y={34} size={34} delay={0} /><Butterfly tone="blue" x={80} y={47} size={40} delay={1.4} />
          <Butterfly tone="gold" x={76} y={13} size={26} delay={2.6} /><Butterfly tone="blue" x={24} y={14} size={30} delay={3.4} />
        </div>
        <div className={styles.title}>
          <p className={styles.kicker}>Mis XV años</p>
          <h1 id="cuento-title" data-long={name.length > 16 || undefined}>{name}</h1>
          <p className={styles.coverDate}>{datePart(start, { day: "numeric", month: "long", year: "numeric" })}</p>
          {!noviRsvp && data.guest && <p className={styles.guest}>Para {data.guest.name}</p>}
          <a className={styles.enter} href="#cuento-comienza">Entrar al cuento <span aria-hidden="true">↓</span></a>
        </div>
        <p className={styles.threshold} aria-hidden="true">Hay noches<br />que empiezan<br />como un cuento</p>
        <div className={styles.flood} />
      </div>
    </section>

    <section id="cuento-comienza" className={styles.page} data-beat="welcome" aria-labelledby="cuento-welcome">
      <div className={styles.leaf}>
        <h2 id="cuento-welcome">Había una vez…</h2>
        {content.hero.hosts && <p className={styles.hosts}>{content.hero.hosts}</p>}
        <p className={styles.inviteName}>{name}</p>
        {narrative.map(([role, block]) => <div key={role} className={styles.tale}>
          {block.heading && <h3>{block.heading}</h3>}
          {block.paragraphs.map((paragraph, index) => <LitParagraph key={index} className={role === narrative[0][0] && index === 0 ? styles.firstParagraph : undefined}>{paragraph}</LitParagraph>)}
          {block.attribution && <p className={styles.signature}>{block.attribution}</p>}
        </div>)}
      </div>
      {portrait && <figure className={styles.portrait} data-beat="portrait"><img src={portrait.src} alt={portrait.alt} width={820} height={1000} loading="lazy" decoding="async" /></figure>}
    </section>

    <section className={styles.night} data-beat="date" aria-labelledby="cuento-date">
      <div className={styles.nightStage}>
        <h2 id="cuento-date">Cuando el reloj marque <em>{clock.phrase ?? "la hora"}</em></h2>
        <StoryClock hourAngle={clock.hourAngle} minuteAngle={clock.minuteAngle} />
        <p className={styles.fullDate}><time dateTime={start}><span>{datePart(start, { weekday: "long" })}</span> <b>{datePart(start, { day: "numeric" })}</b> <span>{datePart(start, { month: "long" })}</span></time></p>
        <p className={styles.yearHour}>{datePart(start, { year: "numeric" })} · {hourOf(start)}</p>
        {capabilities.countdown && <Countdown target={start} variant="classic" className={styles.countdown} />}
      </div>
    </section>

    <section className={styles.venue} data-beat="venue" aria-labelledby="cuento-venue">
      <div className={styles.archWide}><div style={frameArtwork(artwork, artwork.windows.venue, 2.3, 1)} /></div>
      <div className={styles.venueCopy}>
        <p className={styles.lead}>El castillo de esta noche</p>
        <h2 id="cuento-venue">{reception.venue.name}</h2>
        <p>{reception.venue.address}</p>
        <p>Recepción, {hourOf(`${reception.date}T${reception.time}:00-05:00`)}</p>
        {reception.venue.map && <a className={styles.button} href={reception.venue.map.href} {...external}>Cómo llegar <span aria-hidden="true">↗</span></a>}
      </div>
      {ceremony && <div className={styles.ceremony}>
        <h3>Antes, la ceremonia</h3><p>{ceremony.venue.name}</p><p>{ceremony.venue.address}</p><p>{hourOf(`${ceremony.date}T${ceremony.time}:00-05:00`)}</p>
        {ceremony.venue.map && <a className={styles.link} href={ceremony.venue.map.href} {...external}>Cómo llegar a la ceremonia <span aria-hidden="true">↗</span></a>}
      </div>}
    </section>

    {transport && <section className={styles.transport} data-beat="transport" aria-labelledby="cuento-transport">
      <h2 id="cuento-transport">La carroza sale a tiempo</h2>
      <ol className={styles.route}>
        <li><h3>{transport.meetingPoint.name}</h3>{transport.meetingPoint.address && <p>{transport.meetingPoint.address}</p>}<a className={styles.link} href={transport.meetingPoint.mapsUrl} {...external}>Ver el punto de encuentro <span aria-hidden="true">↗</span></a></li>
        <li><h3>Salida, {hourOf(transport.departureAt)}</h3><p>{datePart(transport.departureAt, { weekday: "long", day: "numeric", month: "long" })}</p></li>
        <li><h3>{reception.venue.name}</h3><p>Llegada a la celebración</p></li>
      </ol>
      {transport.instructions && <p>{transport.instructions}</p>}
    </section>}

    {details.length > 0 && <section className={styles.details} data-beat="details" aria-labelledby="cuento-details">
      <h2 id="cuento-details">Antes de que suenen las campanas</h2>
      {details.map((detail, index) => <article key={index} className={styles.detail}>
        <div className={styles.arch}><div style={frameArtwork(artwork, windowFor[detail.kind as keyof typeof windowFor] ?? artwork.windows.note, 2.6, 0.72)} /></div>
        <div><h3>{detail.title}</h3>{detail.body.split(" · ").map((line, lineIndex) => <p key={lineIndex}>{line}</p>)}</div>
      </article>)}
    </section>}

    <section className={styles.ending} data-beat="rsvp" aria-labelledby="cuento-ending" style={door}>
      <div className={styles.endingArt} aria-hidden="true"><div className={styles.endingScene}><img src={artwork.src} alt="" width={artwork.width} height={artwork.height} loading="lazy" /><i className={styles.doorLight} /></div></div>
      <div className={styles.endingCopy}>
        {(rsvpUrl || noviRsvp) && <>
          <h2 id="cuento-ending">Falta un personaje: <em>tú</em></h2>
          {rsvp?.deadline && <p>Confirma antes del {datePart(`${rsvp.deadline}T12:00:00-05:00`, { day: "numeric", month: "long" })}.</p>}
          {rsvpUrl && <a className={styles.buttonGold} href={rsvpUrl} {...external}>Confirmar por WhatsApp <span aria-hidden="true">↗</span></a>}
          {noviRsvp && <><noscript>Activa JavaScript para consultar y confirmar tu invitación personalizada.</noscript><Suspense fallback={<p>Abre tu enlace personalizado para confirmar tu asistencia.</p>}><NoviRsvp slug={publicFacts.event.slug} className={styles.internalRsvp} /></Suspense></>}
        </>}
        <p className={styles.closingName} id={rsvpUrl || noviRsvp ? undefined : "cuento-ending"}>{name}</p>
        {content.footer?.message && <p>{content.footer.message}</p>}
        {content.footer?.hashtag && <p>{content.footer.hashtag}</p>}
      </div>
    </section>
  </main>;
}
