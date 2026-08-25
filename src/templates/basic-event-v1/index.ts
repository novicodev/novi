import { defaultConfig, renderOrder } from "./config";
import { defaultTheme } from "./theme";

export const BasicEventTemplate = {
  id: "basic-event-v1" as const,
  name: "Básico",
  defaultConfig,
  defaultTheme,
  renderOrder,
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

export type BasicEventTemplateType = typeof BasicEventTemplate;
export { defaultConfig, renderOrder, defaultTheme };
export type { SectionId } from "./config";
