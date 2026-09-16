import type { TemplateCompose } from "@/templates/registry";
import type { SectionId } from "./config";
import { Hero as SharedHero } from "@/components/invitations/sections/Hero";
import { Countdown as SharedCountdown } from "@/components/invitations/sections/Countdown";
import { EventInfo as SharedEventInfo } from "@/components/invitations/sections/EventInfo";
import { Gallery as SharedGallery } from "@/components/invitations/sections/Gallery";
import { Location as SharedLocation } from "@/components/invitations/sections/Location";
import { RSVP as SharedRSVP } from "@/components/invitations/sections/RSVP";
import { Footer as SharedFooter } from "@/components/invitations/sections/Footer";

/**
 * elegante-v1 composition — adapters over the 7 shared sections (same set as
 * basic-event-v1) + a distinctive wrapper. Imported ONLY by
 * invitations/renderer (ADR-0002 rule 2: registry stays data-only so
 * CreateEventButton never ships section components).
 *
 * Basic-style theming: sections read config.theme inline per section, so the
 * wrapper injects no custom properties (no var table — ADR-0002 rule 3).
 */
export const eleganteV1Compose: TemplateCompose<SectionId> = {
  adapters: {
    hero: ({ config }) => (
      <SharedHero hero={config.hero} event={config.event} theme={config.theme} />
    ),
    countdown: ({ config }) => (
      <SharedCountdown countdown={config.countdown} eventDate={config.event.date} />
    ),
    eventInfo: ({ config }) => <SharedEventInfo event={config.event} />,
    gallery: ({ config }) => <SharedGallery gallery={config.gallery} />,
    location: ({ config }) => <SharedLocation location={config.location} />,
    rsvp: ({ config, preview }) => (
      <SharedRSVP rsvp={config.rsvp} preview={preview} slug={config.event.slug} />
    ),
    footer: ({ config }) => <SharedFooter event={config.event} />,
  },
  wrap(children) {
    return <div className="template-elegante-v1 bg-background text-foreground">{children}</div>;
  },
};
