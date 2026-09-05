import type { InvitationData } from "@/invitations/runtime/types";
import { Reveal } from "@/invitations/kit/motion/Reveal";
import { formatGuestAddressee } from "@/invitations/kit/guest/format";
import { CatalinaCountdown } from "./components/CatalinaCountdown";
import { CatalinaMusic } from "./components/CatalinaMusic";
import { CatalinaRsvp } from "./components/CatalinaRsvp";
import "./catalina.css";

function formatDate(startsAt: string, timeZone: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  }).format(new Date(startsAt));
}

function formatShortDate(startsAt: string, timeZone: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone,
  })
    .format(new Date(startsAt))
    .replaceAll("/", " · ");
}

function formatTime(startsAt: string, timeZone: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
  }).format(new Date(startsAt));
}

function formatDeadline(deadline: string, timeZone: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  }).format(new Date(deadline));
}

export default function CatalinaInvitation({ data }: { data: InvitationData }) {
  const { event, content, guest, rsvp, music, capabilities } = data;
  const longDate = formatDate(event.startsAt, event.timeZone);
  const shortDate = formatShortDate(event.startsAt, event.timeZone);
  const eventTime = formatTime(event.startsAt, event.timeZone);
  const deadline = rsvp?.deadline ? formatDeadline(rsvp.deadline, event.timeZone) : null;

  return (
    <main className="catalina-root" data-runtime-release="catalina-xv@1">
      <Reveal />
      <section className="cover" aria-labelledby="hero-title">
        <div className="cover-art" aria-hidden="true" />
        <div className="cover-wash" aria-hidden="true" />
        <div className="floral-corner floral-corner-tl" aria-hidden="true">✿</div>
        <div className="floral-corner floral-corner-tr" aria-hidden="true">❀</div>
        <div className="floral-corner floral-corner-bl" aria-hidden="true">❀</div>
        <div className="floral-corner floral-corner-br" aria-hidden="true">✿</div>
        <div className="butterfly butterfly-left" aria-hidden="true">🦋</div>
        <div className="butterfly butterfly-right" aria-hidden="true">🦋</div>
        <div className="cover-copy">
          <span className="aurora-crown" aria-hidden="true">♕</span>
          {content.hero.eyebrow ? <p className="eyebrow light">{content.hero.eyebrow}</p> : null}
          {content.hero.kicker ? <p className="aurora-kicker">{content.hero.kicker}</p> : null}
          <p className="small-title">Mis</p>
          <h1 id="hero-title">{content.hero.title}</h1>
          <p className="name">{content.hero.protagonist}</p>
          <p className="cover-date" aria-label={`${longDate}, ${eventTime}`}>
            <span>{shortDate}</span><span aria-hidden="true">·</span><span>{eventTime}</span>
          </p>
          <p className="cover-venue">{content.hero.venueLabel || event.venue.name}</p>
          <a className="scroll-arrow" href="#historia" aria-label="Ver invitación">↓</a>
        </div>
      </section>

      {capabilities.includes("guest-personalization") && guest ? (
        <section className="guest-welcome" aria-label="Invitación personalizada">
          <p className="eyebrow">Esta invitación es para</p>
          <p className="guest-name">{formatGuestAddressee(guest)}</p>
          <p>Nos hará muy felices compartir esta noche contigo.</p>
        </section>
      ) : null}

      <section className="section story" id="historia" data-reveal>
        <p className="eyebrow">Una nueva etapa</p>
        <div className="invite-block">
          {content.invitation.hostLabel ? <p className="invite-family">{content.invitation.hostLabel}</p> : null}
          {content.invitation.hosts ? <p className="invite-parents">{content.invitation.hosts}</p> : null}
          {content.invitation.invitationLine ? <p className="invite-cta">{content.invitation.invitationLine}</p> : null}
          <p className="invite-hero">{content.hero.protagonist.split(" ")[0]}</p>
        </div>
        {content.invitation.heading ? <h2 className="story-heading">{content.invitation.heading}</h2> : null}
        <div className="copy">
          {content.invitation.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {content.invitation.signature ? <p className="signature">Con cariño,<br /><strong>{content.invitation.signature}</strong></p> : null}
        </div>
      </section>

      <section className="section event" data-reveal aria-labelledby="date-title">
        <p className="eyebrow">Reserva la fecha</p>
        <h2 id="date-title" className="sr-only">Fecha y hora</h2>
        <div className="event-card">
          <div className="event-card-col"><span className="label">Fecha</span><strong className="date-display">{longDate}</strong></div>
          <div className="event-card-col"><span className="label">Recepción</span><strong className="time-display">{eventTime}</strong></div>
        </div>
        {capabilities.includes("countdown") ? <CatalinaCountdown startsAt={event.startsAt} /> : null}
        {deadline ? <p className="countdown-rsvp-hint">Confirma antes del <strong>{deadline}</strong></p> : null}
        <time dateTime={event.startsAt} hidden>{longDate} · {eventTime}</time>
      </section>

      <section className="section venue" data-reveal aria-labelledby="venue-title">
        {capabilities.includes("venue-map") && event.venue.mapEmbedUrl ? (
          <div className="location-map"><iframe title={`Ubicación ${event.venue.name}`} src={event.venue.mapEmbedUrl} allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /></div>
        ) : null}
        <div className="venue-copy">
          <p className="eyebrow">El lugar</p>
          <h2 id="venue-title">{event.venue.name}</h2>
          <address>{event.venue.address}</address>
          {event.venue.directionsUrl ? <a className="button" href={event.venue.directionsUrl} target="_blank" rel="noreferrer">Cómo llegar ↗</a> : null}
          <p className="venue-note">Recepción <strong>{eventTime}</strong> — Te esperamos puntual para disfrutar la noche desde el inicio.</p>
        </div>
      </section>

      {content.details.length ? (
        <section className="section details" data-reveal aria-labelledby="details-title">
          <p className="eyebrow">Detalles de la noche</p>
          <h2 id="details-title" className="details-title">Todo pensado para celebrar juntos.</h2>
          <div className="detail-grid">
            {content.details.map((detail, index) => (
              <article key={detail.id}>
                <span className="detail-symbol" aria-hidden="true">{["✦", "◌", "♡"][index] || "✧"}</span>
                <h3>{detail.title}</h3>
                <p>{detail.body}</p>
                {detail.colors?.length ? <div className="color-dots" aria-hidden="true">{detail.colors.map((color) => <span key={color} style={{ background: color }} />)}</div> : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {capabilities.includes("rsvp-whatsapp") && rsvp ? (
        <section className="section rsvp" data-reveal aria-labelledby="rsvp-title">
          <p className="eyebrow">Confirma tu asistencia</p>
          <h2 id="rsvp-title">¿Nos acompañas?</h2>
          {deadline ? <p>Por favor confirma antes del <strong>{deadline}</strong>.</p> : null}
          <CatalinaRsvp rsvp={rsvp} />
          {content.footer?.hashtag ? <p className="hashtag-inline">{content.footer.hashtag}</p> : null}
        </section>
      ) : null}

      {capabilities.includes("music") && music ? <CatalinaMusic music={music} /> : null}
      <footer data-reveal>
        {content.footer?.hashtag ? <p className="hashtag">{content.footer.hashtag} · Catalina XV</p> : null}
        {music ? <p className="footer-sub">♪ {music.title} — Toca Música para reproducir</p> : null}
        <p className="footer-name">{content.hero.protagonist} · XV</p>
        {content.footer?.message ? <small>{content.footer.message}</small> : null}
      </footer>
    </main>
  );
}
