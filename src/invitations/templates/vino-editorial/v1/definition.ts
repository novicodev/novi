import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { vinoEditorialManifest } from "./manifest";
import { projectVinoEditorial } from "./project";
import { VinoEditorialDraftSchema, VinoEditorialProductionSettingsSchema, VinoEditorialPublishedSchema } from "./schema";

export const vinoEditorialV1 = defineTemplate({
  release: vinoEditorialManifest.release,
  label: vinoEditorialManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["xv"], message: "Moño rosa solo admite XV años." },
  documentSchema: { draft: VinoEditorialDraftSchema, published: VinoEditorialPublishedSchema },
  project: projectVinoEditorial,
  load: () => import("./Invitation"),
  theme: { className: "vino-editorial-theme", colors: { background: "#fffaf7", surface: "#f5dfe4", text: "#784d62", muted: "#9b7180", primary: "#784d62", accent: "#c57f92" }, typography: { body: "SatinSans, sans-serif", display: "SatinSerif, serif", script: "SatinScript, cursive" } },
  production: {
    variant: vinoEditorialManifest.variant,
    variantLabel: "Moño de satén",
    settingsSchema: VinoEditorialProductionSettingsSchema,
    privateSettingsSchema: VinoEditorialProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...vinoEditorialManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: vinoEditorialManifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
