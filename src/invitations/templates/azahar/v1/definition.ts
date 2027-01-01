import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { azaharManifest } from "./manifest";
import { projectAzahar } from "./project";
import { AzaharDraftSchema, AzaharProductionSettingsSchema, AzaharPublishedSchema } from "./schema";

export const azaharV1 = defineTemplate({
  release: azaharManifest.release,
  label: azaharManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["boda"], message: "Azahar solo admite bodas." },
  documentSchema: { draft: AzaharDraftSchema, published: AzaharPublishedSchema },
  project: projectAzahar,
  load: () => import("./Invitation"),
  theme: { className: "azahar-theme", colors: { background: "#d9d0c1", surface: "#d9d0c1", text: "#46382d", muted: "#5d4b39", primary: "#46382d", accent: "#5d4b39" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: azaharManifest.variant,
    variantLabel: "Tallada",
    settingsSchema: AzaharProductionSettingsSchema,
    privateSettingsSchema: AzaharProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...azaharManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: azaharManifest.supportedCapabilities,
    organizedTransport: false,
    validateProductionAnswers: false,
  },
});
