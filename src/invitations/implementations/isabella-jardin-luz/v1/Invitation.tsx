import type { InvitationData } from "@/invitations/runtime/types";
import { Reveal } from "@/invitations/kit/motion/Reveal";
import { formatGuestAddressee } from "@/invitations/kit/guest/format";
import { useCountdown } from "@/invitations/kit/countdown/useCountdown";
import { buildWhatsAppRsvpUrl } from "@/invitations/kit/rsvp/whatsapp";
import "./isabella.css";

function dateLabel(value: string, timeZone: string) { return new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone }).format(new Date(value)); }
function timeLabel(value: string, timeZone: string) { return new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", hour12: true, timeZone }).format(new Date(value)); }

function IsabellaCountdown({ target }: { target: string }) {
  const left = useCountdown(target, { intervalMs: 1000 });
  if (!left) return null;
  return <div className="isabella-countdown" aria-label="Cuenta regresiva"><strong>{left.days}</strong><span>días</span><strong>{left.hours}</strong><span>horas</span><strong>{left.minutes}</strong><span>min</span></div>;
}

export default function IsabellaInvitation({ data }: { data: InvitationData }) {
  const { event, content, guest, rsvp, capabilities } = data;
  const date = dateLabel(event.startsAt, event.timeZone);
  const time = timeLabel(event.startsAt, event.timeZone);
  const rsvpUrl = rsvp ? buildWhatsAppRsvpUrl({ phone: rsvp.phone, message: rsvp.message, guestName: guest?.name }) : null;
  return <main className="isabella-root">
    <Reveal />
    <section className="isabella-hero" aria-labelledby="isabella-title"><div className="isabella-orbit" aria-hidden="true" /><p className="isabella-overline">Una noche para recordar</p><p className="isabella-pretitle">{content.hero.kicker ?? "Mis quince años"}</p><h1 id="isabella-title">{content.hero.title}</h1><p className="isabella-name">{content.hero.protagonist}</p><p className="isabella-hero-date">{date}</p><a className="isabella-scroll" href="#isabella-invitation" aria-label="Continuar">↓</a></section>
    {guest ? <section className="isabella-guest" aria-label="Invitación personalizada"><span>Esta invitación es para</span><strong>{formatGuestAddressee(guest)}</strong></section> : null}
    <section id="isabella-invitation" className="isabella-copy isabella-section" data-reveal><p className="isabella-overline">Con cariño</p><p className="isabella-script">{content.hero.protagonist.split(" ")[0]}</p>{content.invitation.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}{content.invitation.signature ? <p className="isabella-signature">{content.invitation.signature}</p> : null}</section>
    <section className="isabella-date isabella-section" data-reveal><p className="isabella-overline">El momento</p><h2>{date}</h2><p>{time}</p>{capabilities.includes("countdown") ? <IsabellaCountdown target={event.startsAt} /> : null}</section>
    <section className="isabella-place isabella-section" data-reveal><div><p className="isabella-overline">Nos encontramos en</p><h2>{event.venue.name}</h2><address>{event.venue.address}</address></div>{capabilities.includes("venue-map") && event.venue.directionsUrl ? <a className="isabella-button" href={event.venue.directionsUrl} target="_blank" rel="noreferrer">Ver indicaciones</a> : null}</section>
    {content.details.length > 0 ? <section className="isabella-details isabella-section" data-reveal><p className="isabella-overline">Para tener en cuenta</p><div className="isabella-details-grid">{content.details.map((detail) => <article key={detail.id}><span aria-hidden="true">✦</span><h3>{detail.title}</h3><p>{detail.body}</p></article>)}</div></section> : null}
    {rsvpUrl && capabilities.includes("rsvp-whatsapp") ? <section className="isabella-rsvp isabella-section" data-reveal><p className="isabella-overline">Tu presencia</p><h2>Será el regalo más bonito</h2><p>Confirma tu asistencia antes de la fecha indicada.</p><a className="isabella-button isabella-button-light" href={rsvpUrl} target="_blank" rel="noreferrer">Confirmar por WhatsApp</a></section> : null}
    <footer className="isabella-footer"><p>{content.footer?.message ?? "Con amor"}</p><small>{event.name}</small></footer>
  </main>;
}
