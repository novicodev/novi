import { defaultConfig, renderOrder } from "./config";
import { defaultTheme } from "./theme";

export const EditorialCalidaTemplate = {
  id: "editorial-calida-v1" as const,
  name: "Editorial Cálida",
  defaultConfig,
  defaultTheme,
  renderOrder,
  sections: {
    hero: "Hero",
    intro: "Intro",
    reserve: "Reserve",
    location: "Location",
    rsvp: "RSVP",
    photoShare: "PhotoShare",
    footer: "Footer",
  },
} as const;

export type EditorialCalidaTemplateType = typeof EditorialCalidaTemplate;
export { defaultConfig, renderOrder, defaultTheme };
export type { SectionId } from "./config";
