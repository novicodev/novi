import { defaultConfig, renderOrder } from "./config";
import { editorialCalidaV1Definitions } from "./definitions";
import { defaultTheme } from "./theme";

export const EditorialCalidaTemplate = {
  id: "editorial-calida-v1" as const,
  name: "Editorial Cálida",
  defaultConfig,
  defaultTheme,
  renderOrder,
  /** Data-only editor surface (spec: component-definitions) — flows through the registry entry. */
  definitions: editorialCalidaV1Definitions,
  /** RSC `?invitacion=` carve-out: intro/rsvp adapters consume identityName. */
  supportsGuestIdentity: true,
  sections: {
    hero: "Hero",
    intro: "Intro",
    reserve: "Reserve",
    location: "Location",
    rsvp: "RSVP",
    photoShare: "PhotoShare",
    music: "Music",
    footer: "Footer",
  },
} as const;

export type EditorialCalidaTemplateType = typeof EditorialCalidaTemplate;
export { defaultConfig, renderOrder, defaultTheme };
export type { SectionId } from "./config";
