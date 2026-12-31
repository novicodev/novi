import type { StoryArtwork } from "./artwork";

export const cuentoDeHadasManifest = {
  release: { implementationKey: "cuento-de-hadas", version: 1 },
  label: "Cuento de hadas · Castillo · v1",
  variant: "castillo",
  defaults: { palette: "azul-noche", typography: "parisienne-cormorant", heroFocalPoint: "center" },
  artwork: { key: "castillo-v1" },
  supportedCapabilities: ["countdown", "guest-personalization", "rsvp-whatsapp", "rsvp-novi", "guest-management"],
} as const;

/**
 * The template's own illustration, shared by every invitation of the family.
 * The coordinates belong to this file: measure them again if it changes.
 */
export const castleArtwork: StoryArtwork = {
  src: "/invitation-releases/cuento-de-hadas/v1/castillo.webp",
  width: 941,
  height: 1672,
  alt: "Ilustración de una quinceañera de espaldas frente a un castillo",
  door: { x: 0.623, y: 0.294 },
  windows: { venue: { x: 0.64, y: 0.15 } },
};
