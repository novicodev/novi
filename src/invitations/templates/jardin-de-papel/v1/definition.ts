import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { jardinDePapelManifest } from "./manifest";
import { projectJardinDePapel } from "./project";
import { JardinDePapelDraftSchema, JardinDePapelProductionSettingsSchema, JardinDePapelPublishedSchema } from "./schema";

export const jardinDePapelV1 = defineTemplate({
  release: jardinDePapelManifest.release,
  label: jardinDePapelManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["xv"], message: "Jardín de papel solo admite XV años." },
  documentSchema: { draft: JardinDePapelDraftSchema, published: JardinDePapelPublishedSchema },
  project: projectJardinDePapel,
  load: () => import("./Invitation"),
  theme: { className: "jardin-de-papel-theme", colors: { background: "#fffaf2", surface: "#fffaf2", text: "#0f4f49", muted: "#0f4f49", primary: "#0f4f49", accent: "#b01650" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: jardinDePapelManifest.variant,
    variantLabel: "Recorte",
    settingsSchema: JardinDePapelProductionSettingsSchema,
    privateSettingsSchema: JardinDePapelProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...jardinDePapelManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: jardinDePapelManifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
