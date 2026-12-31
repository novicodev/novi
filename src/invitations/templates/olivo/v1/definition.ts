import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { olivoManifest } from "./manifest";
import { projectOlivo } from "./project";
import { OlivoDraftSchema, OlivoProductionSettingsSchema, OlivoPublishedSchema } from "./schema";

export const olivoV1 = defineTemplate({
  release: olivoManifest.release,
  label: olivoManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["boda"], message: "Olivo solo admite bodas." },
  documentSchema: { draft: OlivoDraftSchema, published: OlivoPublishedSchema },
  project: projectOlivo,
  load: () => import("./Invitation"),
  theme: { className: "olivo-theme", colors: { background: "#f7f2e7", surface: "#f7f2e7", text: "#3f4a37", muted: "#3f4a37", primary: "#3f4a37", accent: "#6b4d12" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: olivoManifest.variant,
    variantLabel: "Papelería",
    settingsSchema: OlivoProductionSettingsSchema,
    privateSettingsSchema: OlivoProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...olivoManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: olivoManifest.supportedCapabilities,
    organizedTransport: false,
    validateProductionAnswers: false,
  },
});
