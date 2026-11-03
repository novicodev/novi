import { luzV1Components } from "./presentation";

/** Serializable release metadata. Never import a server compiler here. */
export const luzDeGraciaManifest = {
  release: { implementationKey: "luz-de-gracia", version: 1 },
  label: "Luz de Gracia · Arco eucarístico · v1",
  components: luzV1Components,
  variant: "arco-eucaristico",
  palettes: {
    "marfil-oro": {
      background: "#F8F5ED",
      surface: "#FFFCF5",
      sand: "#E5DCCB",
      gold: "#B79A60",
      taupe: "#6B604E",
      ink: "#30382D",
      sage: "#A6AA94",
      goldText: "#79623F",
      taupeStrong: "#5F5546",
    },
  },
  typography: {
    "cormorant-dm-sans": {
      display: "Cormorant Garamond",
      body: "DM Sans",
    },
  },
  artwork: {
    key: "luz-arco-v1",
    source: "/invitation-releases/luz-de-gracia/v1/hero-arco-acuarela-v1.webp",
    provenance: "Synthetic architectural watercolor generated for issue 314; no real people or venue. See ASSETS.md.",
  },
  illustration: {
    source: "/invitation-releases/luz-de-gracia/v1/comunion-acuarela-v1.webp",
    width: 1086,
    height: 1448,
    provenance: "Synthetic watercolor generated for issue 314; no real people or locations. See ASSETS.md.",
  },
  defaults: { palette: "marfil-oro", typography: "cormorant-dm-sans" },
  supportedCapabilities: [
    "countdown",
    "guest-personalization",
    "rsvp-whatsapp",
    "rsvp-novi",
    "guest-management",
  ],
} as const;
