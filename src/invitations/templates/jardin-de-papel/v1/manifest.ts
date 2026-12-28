export const jardinDePapelManifest = {
  release: { implementationKey: "jardin-de-papel", version: 1 },
  label: "Jardín de papel · Recorte · v1",
  variant: "recorte",
  defaults: { palette: "jardin-de-papel", typography: "jardin-de-papel", heroFocalPoint: "center" },
  artwork: { key: "recorte-v1" },
  supportedCapabilities: ["countdown", "guest-personalization", "rsvp-whatsapp", "rsvp-novi", "guest-management", "music", "gallery"],
} as const;
