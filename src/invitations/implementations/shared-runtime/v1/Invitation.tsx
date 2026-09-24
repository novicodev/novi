import type { CSSProperties } from "react";
import {
  Countdown,
  EventDateTime,
  Footer,
  Gallery,
  HeroMedia,
  Music,
  Rsvp,
  TextBlock,
  Venue,
} from "@/invitations/kit/primitives";
import {
  getSharedRuntimeLayout,
  isSharedRuntimeCapabilitySupportedByLayout,
} from "@/invitations/runtime/layouts/catalog";
import type { SharedRuntimeInvitationData } from "@/invitations/runtime/types";
import "./shared-runtime.css";

function directionsUrl(placeId: string | null | undefined): string | null {
  return placeId
    ? `https://www.google.com/maps/search/?api=1&query_place_id=${encodeURIComponent(placeId)}`
    : null;
}

export default function SharedRuntimeInvitation({
  data,
}: {
  data: SharedRuntimeInvitationData;
}) {
  const layout = getSharedRuntimeLayout(data.layoutKey);
  const hero = data.assets.find((asset) => asset.role === "hero") ?? null;
  const gallery = data.assets.filter((asset) => asset.role === "gallery");
  const can = (capability: (typeof data.capabilities)[number]) =>
    data.capabilities.includes(capability) && isSharedRuntimeCapabilitySupportedByLayout({
      layoutKey: data.layoutKey,
      capability,
    });
  const style = data.theme.tokens as CSSProperties;
  const isGarden = layout.layoutKey === "garden-editorial";
  const venue = data.facts.event.venue;

  return (
    <main
      className={`shared-runtime shared-runtime--${layout.layoutKey}`}
      style={style}
      data-runtime-release="shared-runtime@1"
      data-runtime-layout={layout.layoutKey}
    >
      <section className="shared-runtime__hero" aria-labelledby="shared-runtime-title">
        <HeroMedia
          asset={hero}
          className="shared-runtime__hero-media"
          imageClassName="shared-runtime__hero-image"
          fallback={<div className="shared-runtime__hero-fallback" aria-hidden="true" />}
        />
        <div className="shared-runtime__hero-copy">
          {data.content.hero.eyebrow ? <p className="shared-runtime__eyebrow">{data.content.hero.eyebrow}</p> : null}
          <h1 id="shared-runtime-title">{data.content.hero.title}</h1>
          <p className="shared-runtime__protagonist">{data.content.hero.protagonist}</p>
          <p className="shared-runtime__venue-label">{data.content.hero.venueLabel ?? venue.name}</p>
        </div>
      </section>

      {can("guest-personalization") && data.guest ? (
        <section className="shared-runtime__guest" aria-label="Invitación personalizada">
          <p>Esta invitación es para</p>
          <strong>{data.guest.name}</strong>
        </section>
      ) : null}

      <section className="shared-runtime__section shared-runtime__invitation">
        <TextBlock
          heading={data.content.invitation.heading}
          paragraphs={data.content.invitation.paragraphs}
          signature={data.content.invitation.signature}
        />
      </section>

      <section className="shared-runtime__section shared-runtime__moment" aria-labelledby="shared-runtime-moment">
        <p className="shared-runtime__eyebrow">El momento</p>
        <h2 id="shared-runtime-moment">Nos encantará celebrar contigo</h2>
        <EventDateTime startsAt={data.facts.event.startsAt} timeZone={data.facts.event.timeZone} />
        {can("countdown") ? <Countdown target={data.facts.event.startsAt} className="shared-runtime__countdown" /> : null}
      </section>

      <section className={`shared-runtime__section shared-runtime__venue ${isGarden ? "shared-runtime__venue--garden" : ""}`}>
        <Venue
          name={venue.name}
          address={venue.address}
          directionsUrl={can("venue-map") ? directionsUrl(venue.placeId) : null}
        />
      </section>

      {data.content.details.length ? (
        <section className="shared-runtime__section shared-runtime__details" aria-label="Detalles">
          {data.content.details.map((detail) => (
            <article key={`${detail.kind}-${detail.title}`}>
              <p className="shared-runtime__eyebrow">{detail.kind.replace("-", " ")}</p>
              <h2>{detail.title}</h2>
              <p>{detail.body}</p>
            </article>
          ))}
        </section>
      ) : null}

      {gallery.length ? <Gallery images={gallery} className="shared-runtime__gallery" /> : null}

      {can("rsvp-whatsapp") && data.rsvp ? (
        <section className="shared-runtime__section shared-runtime__rsvp" aria-label="Confirmación">
          <p className="shared-runtime__eyebrow">Tu presencia</p>
          <h2>¿Nos acompañas?</h2>
          <Rsvp
            phone={data.rsvp?.phone}
            message={data.rsvp?.message ?? ""}
            guestName={data.guest?.name}
            label="Confirmar por WhatsApp"
          />
        </section>
      ) : null}

      <Footer
        className="shared-runtime__footer"
        message={data.content.footer?.message}
        hashtag={data.content.footer?.hashtag}
        eventName={data.facts.event.name}
      />
      {can("music") && data.music ? <Music src={data.music.src} title={data.music.title} className="shared-runtime__music" /> : null}
    </main>
  );
}
