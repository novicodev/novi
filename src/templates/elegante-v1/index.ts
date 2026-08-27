import { defaultConfig, renderOrder } from "./config";
import { eleganteV1Definitions } from "./definitions";
import { defaultTheme } from "./theme";

export const EleganteV1Template = {
  id: "elegante-v1" as const,
  name: "Elegante",
  defaultConfig,
  defaultTheme,
  renderOrder,
  /** Data-only editor surface (spec: component-definitions) — flows through the registry entry. */
  definitions: eleganteV1Definitions,
  /** RSC `?invitacion=` carve-out: no compose adapter consumes identityName. */
  supportsGuestIdentity: false,
  sections: {
    hero: "Hero",
    countdown: "Countdown",
    eventInfo: "EventInfo",
    gallery: "Gallery",
    location: "Location",
    rsvp: "RSVP",
    footer: "Footer",
  },
} as const;

export type EleganteV1TemplateType = typeof EleganteV1Template;
export { defaultConfig, renderOrder, defaultTheme };
export type { SectionId } from "./config";