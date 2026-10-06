import { Fragment, type CSSProperties, type ReactNode } from "react";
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
  type SharedRuntimePrimitiveKey,
} from "@/invitations/runtime/layouts/catalog";
import { NARRATIVE_ROLES } from "@/invitations/runtime/narrative";
import { resolveHeroContract } from "@/invitations/runtime/hero/catalog";
import type { NoviDecorationReference } from "@/invitations/runtime/invitationConfigV1";
import { getNoviAsset, type NoviDecorationPlacement } from "@/invitations/runtime/noviAssets/catalog";
import type { SharedRuntimeInvitationData } from "@/invitations/runtime/types";
import "./shared-runtime.css";

function directionsUrl(placeId: string | null | undefined): string | null {
  return placeId
    ? `https://www.google.com/maps/search/?api=1&query_place_id=${encodeURIComponent(placeId)}`
    : null;
}

function NoviDecorations({
  decorations,
  placement,
}: {
  decorations: readonly NoviDecorationReference[];
  placement: NoviDecorationPlacement;
}) {
  const matching = decorations.filter((decoration) => decoration.placement === placement);
  // The config schema rejects duplicates; render nothing if a transitional caller bypasses it.
  if (matching.length !== 1) return null;
  const assets = matching
    .map((decoration) => ({ decoration, asset: getNoviAsset(decoration.assetKey) }))
    .filter((entry): entry is { decoration: NoviDecorationReference; asset: NonNullable<ReturnType<typeof getNoviAsset>> } =>
      entry.asset !== null && entry.asset.allowedPlacements.includes(placement),
    );
  if (!assets.length) return null;

  return (
    <div className="shared-runtime__decorations" data-decoration-placement={placement} aria-hidden="true">
      {assets.map(({ decoration, asset }) => (
        // Decorative catalog assets never carry client copy or interactive behavior.
        // eslint-disable-next-line @next/next/no-img-element
        <img key={decoration.assetKey} src={asset.source} alt="" />
      ))}
    </div>
  );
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
  const venue = data.facts.event.venue;
  const moments = data.moments ?? [];
  const decorations = data.decorations ?? [];
  const heroVenueLabel = data.content.hero.venueLabel ?? venue.name;
  const heroContract = resolveHeroContract({
    layoutKey: data.layoutKey,
    mediaFocalPoint: data.heroFocalPoint ?? layout.visualPreset.heroFocalPoint,
    hasCornerDecoration: decorations.some((item) => item.placement === "hero-corners"),
  });

  /**
   * This map is intentionally literal. The catalog may choose a named slot's
   * order, but published data can never name a component or inject markup.
   */
  const slots: Record<SharedRuntimePrimitiveKey, ReactNode> = {
    "hero-media": (
      <section
        className="shared-runtime__hero"
        aria-labelledby="shared-runtime-title"
        data-hero-variant={layout.variants.hero}
        data-hero-focal-point={data.heroFocalPoint ?? layout.visualPreset.heroFocalPoint}
        data-hero-text-zone={heroContract.textZone}
        data-hero-text-alignment={heroContract.textAlignment}
        data-hero-overlay={heroContract.overlay}
        data-hero-height={heroContract.height}
        data-hero-has-media={hero ? "true" : "false"}
      >
        <HeroMedia
          asset={hero}
          className="shared-runtime__hero-media"
          imageClassName="shared-runtime__hero-image"
          fallback={<div className="shared-runtime__hero-fallback" aria-hidden="true" />}
        />
        {heroContract.decorationZones.includes("corners") ? <NoviDecorations decorations={decorations} placement="hero-corners" /> : null}
        <div className="shared-runtime__hero-copy">
          {data.content.hero.eyebrow && data.content.hero.eyebrow.length <= 60 ? <p className="shared-runtime__eyebrow">{data.content.hero.eyebrow}</p> : null}
          <h1 id="shared-runtime-title">{data.content.hero.title}</h1>
          {data.content.hero.protagonist.trim().toLocaleLowerCase("es") !== data.content.hero.title.trim().toLocaleLowerCase("es") ? (
            <p className="shared-runtime__protagonist">{data.content.hero.protagonist}</p>
          ) : null}
          {heroVenueLabel.length <= 80 ? <p className="shared-runtime__venue-label">{heroVenueLabel}</p> : null}
        </div>
      </section>
    ),
    "guest-greeting": can("guest-personalization") && data.guest ? (
      <section className="shared-runtime__guest" aria-label="Invitación personalizada">
        <p>Esta invitación es para</p>
        <strong>{data.guest.name}</strong>
      </section>
    ) : null,
    "text-block": data.narrative !== undefined ? NARRATIVE_ROLES.map((role) => {
      const block = data.narrative?.[role];
      return block ? <TextBlock
        key={role}
        className="shared-runtime__section shared-runtime__invitation"
        heading={block.heading}
        paragraphs={block.paragraphs}
        signature={block.attribution}
      /> : null;
    }) : (
      <TextBlock
        className="shared-runtime__section shared-runtime__invitation"
        heading={data.content.invitation.heading}
        paragraphs={data.content.invitation.paragraphs}
        signature={data.content.invitation.signature}
      />
    ),
    "event-date-time": (
      <section className="shared-runtime__section shared-runtime__moment" aria-labelledby="shared-runtime-moment">
        <p className="shared-runtime__eyebrow">El momento</p>
        <h2 id="shared-runtime-moment">Nos encantará celebrar contigo</h2>
        {moments.length ? moments.map((moment) => (
          <article key={`${moment.kind}-${moment.date}-${moment.time}`}>
            <p className="shared-runtime__eyebrow">{moment.kind === "ceremony" ? "Ceremonia" : moment.kind === "reception" ? "Recepción" : "Evento"}</p>
            <EventDateTime startsAt={`${moment.date}T${moment.time}:00-05:00`} timeZone={data.facts.event.timeZone} />
          </article>
        )) : <EventDateTime startsAt={data.facts.event.startsAt} timeZone={data.facts.event.timeZone} />}
        <NoviDecorations decorations={decorations} placement="section-ornament" />
      </section>
    ),
    venue: moments.length ? (
      <section className="shared-runtime__section shared-runtime__venue" aria-label="Lugares">
        {moments.map((moment) => (
          <Venue
            key={`${moment.kind}-${moment.venue.name}`}
            name={moment.venue.name}
            address={moment.venue.address}
            directionsUrl={moment.venue.map?.href ?? null}
          />
        ))}
      </section>
    ) : (
      <Venue
        className="shared-runtime__section shared-runtime__venue"
        name={venue.name}
        address={venue.address}
        directionsUrl={can("venue-map") ? directionsUrl(venue.placeId) : null}
      />
    ),
    details: data.content.details.length ? (
      <section className="shared-runtime__section shared-runtime__details" aria-label="Detalles" data-details-variant={layout.variants.details}>
        {data.content.details.map((detail) => (
          <article key={`${detail.kind}-${detail.title}`}>
            <p className="shared-runtime__eyebrow">{detail.kind.replace("-", " ")}</p>
            <h2>{detail.title}</h2>
            <p>{detail.body}</p>
          </article>
        ))}
      </section>
    ) : null,
    countdown: can("countdown") ? (
      <section className="shared-runtime__section shared-runtime__countdown-section" aria-label="Cuenta regresiva">
        <Countdown target={data.facts.event.startsAt} className="shared-runtime__countdown" />
      </section>
    ) : null,
    rsvp: can("rsvp-whatsapp") && data.rsvp ? (
      <section className="shared-runtime__section shared-runtime__rsvp" aria-label="Confirmación" data-rsvp-variant={layout.variants.rsvp}>
        <p className="shared-runtime__eyebrow">Tu presencia</p>
        <h2>¿Nos acompañas?</h2>
        <Rsvp
          phone={data.rsvp.phone}
          message={data.rsvp.message}
          guestName={data.guest?.name}
          label="Confirmar por WhatsApp"
        />
      </section>
    ) : null,
    gallery: gallery.length ? <Gallery images={gallery} className="shared-runtime__gallery" /> : null,
    music: can("music") && data.music ? (
      <Music src={data.music.src} title={data.music.title} className="shared-runtime__music" />
    ) : null,
    footer: (
      <>
        <NoviDecorations decorations={decorations} placement="section-divider" />
        <Footer
          className="shared-runtime__footer"
          message={data.content.footer?.message}
          hashtag={data.content.footer?.hashtag}
          eventName={data.facts.event.name}
        />
      </>
    ),
  };

  return (
    <main
      className={`shared-runtime shared-runtime--${layout.layoutKey}`}
      style={style}
      data-runtime-release="shared-runtime@1"
      data-runtime-layout={layout.layoutKey}
      data-visual-preset={layout.visualPreset.id}
      data-surface-preset={layout.visualPreset.surface}
      data-type-scale={layout.visualPreset.typeScale}
    >
      <NoviDecorations decorations={decorations} placement="background-texture" />
      {layout.primitiveOrder.map((slot) => <Fragment key={slot}>{slots[slot]}</Fragment>)}
    </main>
  );
}
