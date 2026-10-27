import { rosaV1Components } from "./presentation";

/** Serializable release metadata. Never import a server compiler here. */
export const rosaCeremonialManifest = {
  release: { implementationKey: "rosa-ceremonial", version: 1 },
  label: "Rosa ceremonial · Tul floral · v1",
  components: rosaV1Components,
  variant: "tul-floral",
  palettes: {
    "rosa-malva": { background: "#fffaf5", ink: "#62485d", blush: "#f1e2eb", closing: "#72566e" },
    "marfil-ciruela": { background: "#fffaf0", ink: "#563e50", blush: "#ece0df", closing: "#624454" },
  },
  typography: {
    "italianno-playfair": { script: "Italianno", display: "Playfair Display", body: "DM Sans", meta: "DM Mono" },
    "parisienne-cormorant": { script: "Parisienne", display: "Cormorant Garamond", body: "DM Sans", meta: "DM Mono" },
  },
  artwork: { key: "rosa-tul-v1", source: "/invitation-releases/rosa-ceremonial/v1/rosa-tul.svg", provenance: "Novi original SVG authored for issue 296" },
  defaults: { palette: "rosa-malva", typography: "italianno-playfair", heroFocalPoint: "center" },
  supportedCapabilities: ["countdown", "guest-personalization", "rsvp-whatsapp", "rsvp-novi", "guest-management"],
} as const;
