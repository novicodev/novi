import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { vitralManifest } from "./manifest";
import { projectVitral } from "./project";
import { VitralDraftSchema, VitralProductionSettingsSchema, VitralPublishedSchema } from "./schema";

export const vitralV1 = defineTemplate({
  release: vitralManifest.release,
  label: vitralManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["xv"], message: "Vitral solo admite XV años." },
  documentSchema: { draft: VitralDraftSchema, published: VitralPublishedSchema },
  project: projectVitral,
  load: () => import("./Invitation"),
  theme: { className: "vitral-theme", colors: { background: "#1a1524", surface: "#1a1524", text: "#fbeed6", muted: "#fbeed6", primary: "#fbeed6", accent: "#ffc266" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: vitralManifest.variant,
    variantLabel: "Vidriera",
    settingsSchema: VitralProductionSettingsSchema,
    privateSettingsSchema: VitralProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...vitralManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: vitralManifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
