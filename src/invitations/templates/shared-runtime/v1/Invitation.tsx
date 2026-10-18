import { Fragment, type CSSProperties, type ReactNode } from "react";
import {
  Countdown, EventDateTime, Footer, Gallery, HeroMedia, Rsvp, TextBlock, Venue,
} from "@/invitations/kit/primitives";
import { getCompositionPlan, resolveCompositionBeats, type ResolvedCompositionBeat } from "@/invitations/runtime/composition/catalog";
import { runtimeContentProfile } from "@/invitations/runtime/composition/runtimeProfile";
import type { SemanticSlot } from "@/invitations/runtime/composition/contracts";
import { resolveHeroContract } from "@/invitations/runtime/hero/catalog";
import type { NoviDecorationReference } from "@/invitations/runtime/invitationConfigV1";
import { getSharedRuntimeLayout } from "@/invitations/runtime/layouts/catalog";
import { getNoviAsset, type NoviDecorationPlacement } from "@/invitations/runtime/noviAssets/catalog";
import { resolveSurfaceTokens } from "@/invitations/runtime/semanticSurfaces";
import type { SharedRuntimeInvitationData } from "@/invitations/runtime/types";
import "./shared-runtime.css";

function directionsUrl(placeId: string | null | undefined): string | null {
  return placeId
    ? `https://www.google.com/maps/search/?api=1&query_place_id=${encodeURIComponent(placeId)}`
    : null;
}

function NoviDecorations({ decorations, placement }: {
  decorations: readonly NoviDecorationReference[];
  placement: NoviDecorationPlacement;
}) {
  const matching = decorations.filter((decoration) => decoration.placement === placement);
  if (matching.length !== 1) return null;
  const asset = getNoviAsset(matching[0].assetKey);
  if (!asset?.allowedPlacements.includes(placement)) return null;
  return <div className="shared-runtime__decorations" data-decoration-placement={placement} aria-hidden="true">
    {/* Catalog artwork is non-interactive and carries no client copy. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={asset.source} alt="" />
  </div>;
}

/** The shell owns geometry and surface; empty rendered groups leave no node. */
function SectionFrame({ beat, surfaces, children, decoration }: {
  beat: ResolvedCompositionBeat;
  surfaces: SharedRuntimeInvitationData["theme"]["surfaces"];
  children: ReactNode[];
  decoration?: ReactNode;
}) {
  const populated = children.filter((child) => child !== null && child !== undefined && child !== false);
  if (!populated.length) return null;
  return <section
    className="shared-runtime__frame"
    data-beat={beat.id}
    data-surface-role={beat.frame.surface}
    data-density={beat.frame.density}
    data-width={beat.frame.width}
    data-alignment={beat.frame.alignment}
    data-layout={beat.frame.layout}
    data-transition={beat.frame.transitionFromPrevious}
    style={resolveSurfaceTokens(beat.frame, surfaces) as CSSProperties}
  >
    {decoration}
    <div className="shared-runtime__frame-content">{populated}</div>
  </section>;
}

const momentLabels = { ceremony: "Ceremonia", reception: "Recepción", event: "Evento" } as const;

export default function SharedRuntimeInvitation({ data }: { data: SharedRuntimeInvitationData }) {
  const layout = getSharedRuntimeLayout(data.layoutKey);
  const plan = getCompositionPlan({ key: data.layoutKey, revision: 1 });
  if (plan.heroContract.key !== layout.variants.hero) throw new Error("Composition hero mismatch");
  const profile = runtimeContentProfile(data);
  const beats = resolveCompositionBeats({ plan: { key: plan.key, revision: plan.revision }, profile, guest: data.guest });
  const heroAsset = data.assets.find((asset) => asset.role === "hero") ?? null;
  const galleryAssets = data.assets.filter((asset) => asset.role === "gallery" && asset.src);
  const moments = data.moments ?? [];
  const venue = data.facts.event.venue;
  const decorations = data.decorations ?? [];
  const heroVenueLabel = data.content.hero.venueLabel ?? venue.name;
  const heroContract = resolveHeroContract({
    layoutKey: data.layoutKey,
    mediaFocalPoint: data.heroFocalPoint ?? layout.visualPreset.heroFocalPoint,
    hasCornerDecoration: decorations.some((item) => item.placement === "hero-corners"),
  });
  const legacyOpening = data.content.invitation.heading?.trim() || data.content.invitation.paragraphs.some((p) => p.trim())
    ? { opening: {
      heading: data.content.invitation.heading ?? undefined,
      paragraphs: data.content.invitation.paragraphs,
      attribution: data.content.invitation.signature ?? undefined,
    } }
    : {};
  const narrative = { ...legacyOpening, ...data.narrative };
  const narrativeSlot = (role: "opening" | "reflection" | "transition" | "closing") => {
    const block = narrative[role];
    const meaningful = block && (Boolean(block.heading?.trim()) || block.paragraphs.some((paragraph) => paragraph.trim()));
    return meaningful ? <TextBlock
      key={role}
      className="shared-runtime__narrative"
      heading={block.heading}
      paragraphs={block.paragraphs}
      signature={block.attribution}
    /> : null;
  };

  // Only these literal imports may fulfill catalog slots. Reserved slots stay null.
  const slots: Record<SemanticSlot, ReactNode> = {
    hero: <div
      className="shared-runtime__hero"
      aria-labelledby="shared-runtime-title"
      data-hero-variant={layout.variants.hero}
      data-hero-focal-point={data.heroFocalPoint ?? layout.visualPreset.heroFocalPoint}
      data-hero-text-zone={heroContract.textZone}
      data-hero-text-alignment={heroContract.textAlignment}
      data-hero-overlay={heroContract.overlay}
      data-hero-height={heroContract.height}
      data-hero-has-media={heroAsset ? "true" : "false"}
    >
      <HeroMedia
        asset={heroAsset}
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
    </div>,
    guestGreeting: data.guest?.name.trim() ? <div className="shared-runtime__guest">
      <p>Esta invitación es para</p><strong>{data.guest.name}</strong>
    </div> : null,
    "narrative.opening": narrativeSlot("opening"),
    "narrative.reflection": narrativeSlot("reflection"),
    "narrative.transition": narrativeSlot("transition"),
    "narrative.closing": narrativeSlot("closing"),
    moments: <div className="shared-runtime__moments">
      {moments.length ? moments.map((moment) => <article key={`${moment.kind}-${moment.date}-${moment.time}`}>
        <h2>{momentLabels[moment.kind]}</h2>
        <EventDateTime startsAt={`${moment.date}T${moment.time}:00-05:00`} timeZone={data.facts.event.timeZone} />
      </article>) : <article>
        <h2>Evento</h2>
        <EventDateTime startsAt={data.facts.event.startsAt} timeZone={data.facts.event.timeZone} />
      </article>}
      <NoviDecorations decorations={decorations} placement="section-ornament" />
    </div>,
    countdown: data.capabilities.includes("countdown")
      ? <Countdown target={data.facts.event.startsAt} className="shared-runtime__countdown" /> : null,
    venue: <div className="shared-runtime__venues">
      {moments.length ? moments.map((moment) => <Venue
        key={`${moment.kind}-${moment.venue.name}`}
        name={moment.venue.name}
        address={moment.venue.address}
        directionsUrl={moment.venue.map?.href ?? null}
      />) : <Venue
        name={venue.name}
        address={venue.address}
        directionsUrl={data.capabilities.includes("venue-map") ? directionsUrl(venue.placeId) : null}
      />}
    </div>,
    // Directions are part of the matching Venue primitive; do not repeat facts.
    map: null,
    details: data.content.details.length ? <div className="shared-runtime__details" data-details-variant={layout.variants.details}>
      {data.content.details.map((detail) => <article key={`${detail.kind}-${detail.title}`}>
        <h2>{detail.title}</h2><p>{detail.body}</p>
      </article>)}
    </div> : null,
    gallery: galleryAssets.length ? <Gallery images={galleryAssets} className="shared-runtime__gallery" /> : null,
    rsvp: data.capabilities.includes("rsvp-whatsapp") && data.rsvp ? <div className="shared-runtime__rsvp" data-rsvp-variant={layout.variants.rsvp}>
      <h2>Confirmación</h2>
      <Rsvp phone={data.rsvp.phone} message={data.rsvp.message} guestName={data.guest?.name} label="Confirmar por WhatsApp" />
    </div> : null,
    footer: data.content.footer?.message?.trim() || data.content.footer?.hashtag?.trim() ? <>
      <NoviDecorations decorations={decorations} placement="section-divider" />
      <Footer className="shared-runtime__footer" message={data.content.footer?.message} hashtag={data.content.footer?.hashtag} eventName={data.facts.event.name} />
    </> : null,
    music: null,
    gift: null,
    songRequest: null,
    guestRsvp: null,
  };

  return <main
    className="shared-runtime"
    style={data.theme.tokens as CSSProperties}
    data-runtime-release="shared-runtime@1"
    data-runtime-layout={layout.layoutKey}
    data-visual-preset={layout.visualPreset.id}
    data-type-scale={layout.visualPreset.typeScale}
  >
    {beats.map((beat) => <SectionFrame
      key={beat.id}
      beat={beat}
      surfaces={data.theme.surfaces}
      decoration={beat.id === "welcome" ? <NoviDecorations decorations={decorations} placement="background-texture" /> : null}
    >
      {beat.slots.flatMap((slot) => slots[slot] ? [<Fragment key={slot}>{slots[slot]}</Fragment>] : [])}
    </SectionFrame>)}
  </main>;
}
