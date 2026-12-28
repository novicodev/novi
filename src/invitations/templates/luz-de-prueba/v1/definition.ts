import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { luzDePruebaManifest } from "./manifest";
import { projectLuzDePrueba } from "./project";
import { LuzDePruebaDraftSchema, LuzDePruebaProductionSettingsSchema, LuzDePruebaPublishedSchema } from "./schema";

export const luzDePruebaV1 = defineTemplate({
  release: luzDePruebaManifest.release,
  label: luzDePruebaManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["xv"], message: "Luz de prueba solo admite XV años." },
  documentSchema: { draft: LuzDePruebaDraftSchema, published: LuzDePruebaPublishedSchema },
  project: projectLuzDePrueba,
  load: () => import("./Invitation"),
  theme: { className: "luz-de-prueba-theme", colors: { background: "#f7f4ee", surface: "#f7f4ee", text: "#2a2530", muted: "#2a2530", primary: "#2a2530", accent: "#8a3b52" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: luzDePruebaManifest.variant,
    variantLabel: "Amanecer",
    settingsSchema: LuzDePruebaProductionSettingsSchema,
    privateSettingsSchema: LuzDePruebaProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...luzDePruebaManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: luzDePruebaManifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
