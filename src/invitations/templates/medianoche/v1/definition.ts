import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { medianocheManifest } from "./manifest";
import { projectMedianoche } from "./project";
import { MedianocheDraftSchema, MedianocheProductionSettingsSchema, MedianochePublishedSchema } from "./schema";

export const medianocheV1 = defineTemplate({
  release: medianocheManifest.release,
  label: medianocheManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["xv"], message: "El baile de medianoche solo admite XV años." },
  documentSchema: { draft: MedianocheDraftSchema, published: MedianochePublishedSchema },
  project: projectMedianoche,
  load: () => import("./Invitation"),
  theme: { className: "medianoche-theme", colors: { background: "#e0ebff", surface: "#e0ebff", text: "#19255a", muted: "#19255a", primary: "#19255a", accent: "#304996" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: medianocheManifest.variant,
    variantLabel: "Cristal",
    settingsSchema: MedianocheProductionSettingsSchema,
    privateSettingsSchema: MedianocheProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...medianocheManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: medianocheManifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
