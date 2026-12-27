import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { daliaCoralManifest } from "./manifest";
import { projectDaliaCoral } from "./project";
import { DaliaCoralDraftSchema, DaliaCoralProductionSettingsSchema, DaliaCoralPublishedSchema } from "./schema";

export const daliaCoralV1 = defineTemplate({
  release: daliaCoralManifest.release,
  label: daliaCoralManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["xv"], message: "Dalia coral solo admite XV años." },
  documentSchema: { draft: DaliaCoralDraftSchema, published: DaliaCoralPublishedSchema },
  project: projectDaliaCoral,
  load: () => import("./Invitation"),
  theme: { className: "dalia-coral-theme", colors: { background: "#ffe9dd", surface: "#ffe9dd", text: "#560c22", muted: "#560c22", primary: "#560c22", accent: "#d63631" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: daliaCoralManifest.variant,
    variantLabel: "Flor gigante",
    settingsSchema: DaliaCoralProductionSettingsSchema,
    privateSettingsSchema: DaliaCoralProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...daliaCoralManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: daliaCoralManifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
