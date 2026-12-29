import { Moments } from "@/invitations/kit/moments/Moments";
import Image from "next/image";
import { Suspense, type CSSProperties } from "react";
import { Hero } from "@/invitations/kit/hero/Hero";
import { Reveal } from "@/invitations/kit/motion/Reveal";
import { NoviRsvp } from "@/invitations/kit/rsvp/NoviRsvp";
import { NoviSignature } from "@/invitations/kit/signature/NoviSignature";
import { buildWhatsAppRsvpUrl } from "@/invitations/kit/rsvp/whatsapp";
import { renderDetails } from "@/invitations/runtime/contentDetails";
import { projectNarrative } from "@/invitations/runtime/narrative";
import type { LuzInvitationData } from "./project";
import { luzDeGraciaManifest as manifest } from "./manifest";
import { Countdown } from "./components/Countdown";
import { CrossMark, WheatSprig } from "./components/Ornaments";
import styles from "./Invitation.module.css";

const TIME_ZONE = "America/Bogota";

function datePart(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("es-CO", { timeZone: TIME_ZONE, ...options }).format(new Date(date));
}

function momentDate(moment: { date: string; time: string }) {
  return `${moment.date}T${moment.time}:00-05:00`;
}

function capitalize(value: string) {
  return value.charAt(0).toLocaleUpperCase("es-CO") + value.slice(1);
}

function initials(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase("es-CO"))
    .join("");
}

export default function Invitation({ data }: { data: LuzInvitationData }) {
  const { content, design, capabilities, publicFacts } = data;
  const palette = manifest.palettes[design.palette];
  const fonts = manifest.typography[design.typography];
  const ceremony = content.moments[0];
  const narrative = projectNarrative(content.narrative);
  const narrativeBlocks = Object.entries(narrative);
  const details = renderDetails(content.details);
  const start = publicFacts.event.startsAt;
  const noviRsvp = Boolean(capabilities.noviRsvp);
  const whatsappRsvp = capabilities.whatsappRsvp?.payload;
  const rsvpUrl = whatsappRsvp
    ? buildWhatsAppRsvpUrl({ ...whatsappRsvp, guestName: data.guest?.name })
    : null;
  const hasRsvp = noviRsvp || Boolean(rsvpUrl);

  let sectionNumber = 0;
  const mark = (label: string) => (
    <p className={styles.mark}>
      <span>{String(++sectionNumber).padStart(2, "0")}</span>
      <span>{label}</span>
    </p>
  );

  const theme = {
    "--luz-paper": palette.background,
    "--luz-surface": palette.surface,
    "--luz-sand": palette.sand,
    "--luz-gold": palette.gold,
    "--luz-taupe": palette.taupe,
    "--luz-ink": palette.ink,
    "--luz-sage": palette.sage,
    "--luz-gold-text": palette.goldText,
    "--luz-taupe-strong": palette.taupeStrong,
    "--luz-serif": `"Luz ${fonts.display}", Georgia, serif`,
    "--luz-sans": `"Luz ${fonts.body}", Arial, sans-serif`,
  } as CSSProperties;

  return (
    <main className={styles.invitation} style={theme} data-release="luz-de-gracia@1" data-sequence={design.sequence}>
      <Reveal />

      <Hero
        variant="centered-artwork"
        headingId="luz-nombre"
        decoration={
          <div className={styles.heroBackdrop} aria-hidden="true">
            <Image
              src={manifest.artwork.source}
              alt=""
              fill
              preload
              sizes="(max-width: 920px) 100vw, 920px"
              className={styles.heroImage}
            />
          </div>
        }
        content={{
          protagonist: content.hero.protagonist,
          eyebrow: "Primera Comunión",
          kicker: content.hero.venueLabel ?? "Acompáñame en este día",
          dateLabel: `${datePart(start, { day: "numeric", month: "long", year: "numeric" })} · ${datePart(start, { hour: "numeric", minute: "2-digit" })}`,
          continuation: { href: "#luz-bienvenida", label: "Entrar a la invitación" },
        }}
        classes={{
          root: styles.hero,
          copy: styles.heroCopy,
          eyebrow: styles.eyebrow,
          kicker: styles.kicker,
          longName: styles.longName,
          date: styles.heroDate,
          continuation: styles.scrollLink,
        }}
      />

      {narrativeBlocks.length > 0 && (
        <section id="luz-bienvenida" className={styles.welcome} data-beat="welcome" data-reveal aria-labelledby="luz-bienvenida-title">
          {mark("Bienvenida")}
          <div className={styles.welcomeGrid}>
            <div className={styles.welcomeAside}>
              <div className={styles.welcomeSeal} aria-hidden="true">
                <CrossMark className={styles.sealCross} />
                <span>{initials(content.hero.protagonist)}</span>
              </div>
              <p className={styles.welcomeKicker}>Una invitación muy especial</p>
              {content.hero.hosts && <p className={styles.hosts}>{content.hero.hosts}</p>}
            </div>
            <div className={styles.welcomeCopy}>
              <h2 id="luz-bienvenida-title">Un día para <i>compartir.</i></h2>
              {narrativeBlocks.map(([role, block]) => (
                <div key={role} className={styles.narrativeBlock}>
                  {block.heading && <h3>{block.heading}</h3>}
                  {block.paragraphs.map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                  {block.attribution && <p className={styles.signature}>{block.attribution}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section
        id={narrativeBlocks.length > 0 ? undefined : "luz-bienvenida"}
        className={styles.dateReveal}
        data-beat="date"
        data-reveal
        aria-labelledby="luz-fecha"
      >
        <p className={styles.eyebrow}>Guarda esta fecha</p>
        <div className={styles.dateLockup}>
          <span className={styles.weekday}>{capitalize(datePart(start, { weekday: "long" }))}</span>
          <span className={styles.day}>{datePart(start, { day: "numeric" })}</span>
          <span className={styles.month}>{datePart(start, { month: "long" })}</span>
          <span className={styles.year}>{datePart(start, { year: "numeric" })}</span>
        </div>
        <h2 id="luz-fecha" className={styles.srOnly}>
          {datePart(start, { day: "numeric", month: "long", year: "numeric" })}
        </h2>
        <p className={styles.dateTime}>
          <time dateTime={start}>{datePart(start, { hour: "numeric", minute: "2-digit" })}</time>
          <span aria-hidden="true">·</span>
          {ceremony.venue.name}
        </p>
        {capabilities.countdown && (
          <div className={styles.countdownShell}>
            <p className={styles.countdownLabel}>Faltan</p>
            <Countdown target={start} variant={data.presentation.countdown} />
          </div>
        )}
      </section>

      <section className={styles.itinerary} data-beat="ceremony" aria-labelledby="luz-itinerario">
        <Image src={manifest.illustration.source} width={120} height={140} alt="" className={styles.itineraryArt} />
        {mark("Los momentos")}
        <p className={styles.eyebrow}>Fe, amor y alegría</p>
        <h2 id="luz-itinerario">Un día lleno de <i>bendiciones</i></h2>
        <p className={styles.itineraryIntro}>{content.moments.length === 2 ? "Dos momentos especiales, una misma alegría." : "Un momento especial, una alegría compartida."} Acompáñame a vivir este día lleno de fe, amor y bendiciones.</p>
        <Moments moments={content.moments.map((moment) => ({
          id: moment.kind,
          dateTime: momentDate(moment),
          timeLabel: datePart(momentDate(moment), { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }),
          title: moment.kind === "ceremony" ? "Mi Primera Comunión" : "Celebremos juntos",
          venue: { ...moment.venue, address: moment.venue.address === "Dirección por confirmar" ? undefined : moment.venue.address },
          icon: moment.kind === "ceremony" ? <CrossMark /> : <WheatSprig />,
        }))} />
      </section>

      {details.length > 0 && (
        <section className={styles.details} data-beat="details" data-reveal aria-labelledby="luz-detalles">
          {mark("Un detalle")}
          <h2 id="luz-detalles">Con <i>cariño.</i></h2>
          <div className={styles.detailGrid}>
            {details.map((detail, index) => (
              <div key={index} className={`${styles.detail} ${detail.kind === "note" ? styles.noteDetail : ""}`}>
                {detail.kind !== "note" && (
                  <span className={styles.detailIndex} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                )}
                {detail.kind !== "note" && <h3>{detail.title}</h3>}
                <p>{detail.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className={styles.closing} data-beat="rsvp" data-reveal aria-labelledby="luz-confirmacion">
        <div className={styles.closingOrnament} aria-hidden="true">
          <CrossMark className={styles.closingCross} />
        </div>
        <p className={styles.eyebrow}>Confirmación</p>
        <h2 id="luz-confirmacion">¿Me <i>acompañas?</i></h2>
        <p className={styles.closingCopy}>Tu presencia hará este día aún más especial.</p>
        {!noviRsvp && data.guest && (
          <p className={styles.guestName}>
            {data.guest.treatment ? `${data.guest.treatment} ` : ""}
            {data.guest.name}
          </p>
        )}
        {rsvpUrl && (
          <>
            <a className={styles.button} href={rsvpUrl} target="_blank" rel="noopener noreferrer">
              Confirmar por WhatsApp <span aria-hidden="true">↗</span>
            </a>
            {whatsappRsvp?.deadline && (
              <p className={styles.deadline}>
                Confirma antes del {datePart(`${whatsappRsvp.deadline}T12:00:00-05:00`, { day: "numeric", month: "long" })}
              </p>
            )}
          </>
        )}
        {noviRsvp && (
          <>
            <noscript>Activa JavaScript para consultar y confirmar tu invitación personalizada.</noscript>
            <Suspense fallback={<p className={styles.rsvpNote}>Abre tu enlace personalizado para confirmar tu asistencia.</p>}>
              <NoviRsvp slug={publicFacts.event.slug} className={styles.internalRsvp} />
            </Suspense>
          </>
        )}
        {!hasRsvp && <p className={styles.rsvpNote}>Tu confirmación se coordina directamente con la familia.</p>}
        <p className={styles.closingName}>{content.hero.protagonist}</p>
      </section>

      <footer className={styles.footer}>
        <WheatSprig className={styles.footerWheat} />
        <p className={styles.footerName}>{content.hero.protagonist}</p>
        <p className={styles.footerMeta}>
          Primera Comunión <span aria-hidden="true">·</span> {datePart(start, { day: "numeric", month: "long", year: "numeric" })}
        </p>
        {content.footer?.message && <p className={styles.footerMessage}>{content.footer.message}</p>}
        <NoviSignature data={data} design="luz-de-gracia" />
      </footer>
    </main>
  );
}
