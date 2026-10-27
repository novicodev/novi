import { xvRomanticoV1Components } from "./presentation";

/** Technical source of executable capabilities, not a promise based on Kit inventory. */
export const xvRomanticoManifest = {
  release: { implementationKey: "xv-romantico", version: 1 },
  label: "XV romántico · Jardín floral · v1",
  components: xvRomanticoV1Components,
  variant: "jardin-floral",
  defaults: { palette: "rosa-marfil", typography: "italianno-playfair", heroFocalPoint: "center" },
  artwork: { key: "jardin-floral-v1", source: "/invitation-releases/xv-romantico/v1/floral.webp", provenance: "Original synthetic artwork generated for issue 181; see docs/qa/issue-181/assets.md" },
  supportedCapabilities: ["countdown", "guest-personalization", "rsvp-whatsapp", "rsvp-novi", "guest-management"],
} as const;
