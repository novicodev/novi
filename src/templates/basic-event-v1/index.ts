import { defaultConfig, renderOrder } from "./config";
import { defaultTheme } from "./theme";

export const BasicEventTemplate = {
  id: "basic-event-v1" as const,
  name: "Basic Event",
  defaultConfig,
  defaultTheme,
  renderOrder,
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
