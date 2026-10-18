import type { TemplateCompose } from "@/invitations/legacy/templates/registry";
import type { SectionId } from "./config";
import { Hero as BasicHero } from "@/invitations/legacy/templates/basic-event-v1/sections/Hero";
import { Countdown as BasicCountdown } from "@/invitations/legacy/templates/basic-event-v1/sections/Countdown";
import { EventInfo as BasicEventInfo } from "@/invitations/legacy/templates/basic-event-v1/sections/EventInfo";
import { Gallery as BasicGallery } from "@/invitations/legacy/templates/basic-event-v1/sections/Gallery";
import { Location as BasicLocation } from "@/invitations/legacy/templates/basic-event-v1/sections/Location";
import { RSVP as BasicRSVP } from "@/invitations/legacy/templates/basic-event-v1/sections/RSVP";
import { Footer as BasicFooter } from "@/invitations/legacy/templates/basic-event-v1/sections/Footer";

/**
 * basic-event-v1 composition — exact JSX previously inlined in the renderer.
 * Imported ONLY by invitations/renderer (ADR-0002 rule 2: registry stays
 * data-only so metadata consumers never ship section components).
 *
 * Basic adopts the themeVars CONTRACT but injects no custom properties: its
 * sections read config.theme inline per section (spec "No leak to basic").
 * The old wrapper-injected --invitation-primary/-secondary/-font had zero
 * consumers and left the contract with this change.
 */
export const basicEventV1Compose: TemplateCompose<SectionId> = {
  adapters: {
    hero: ({ config }) => (
      <BasicHero hero={config.hero} event={config.event} theme={config.theme} />
    ),
    countdown: ({ config }) => (
      <BasicCountdown countdown={config.countdown} eventDate={config.event.date} />
    ),
    eventInfo: ({ config }) => <BasicEventInfo event={config.event} />,
    gallery: ({ config }) => <BasicGallery gallery={config.gallery} />,
    location: ({ config }) => <BasicLocation location={config.location} />,
    rsvp: ({ config, preview }) => (
      <BasicRSVP rsvp={config.rsvp} preview={preview} slug={config.event.slug} />
    ),
    footer: ({ config }) => <BasicFooter event={config.event} />,
  },
  wrap(children) {
    return <div className="bg-background text-foreground">{children}</div>;
  },
};
