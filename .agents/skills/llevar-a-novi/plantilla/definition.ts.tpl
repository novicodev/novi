import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { __camel__Manifest } from "./manifest";
import { project__Pascal__ } from "./project";
import { __Pascal__DraftSchema, __Pascal__ProductionSettingsSchema, __Pascal__PublishedSchema } from "./schema";

export const __camel__V1 = defineTemplate({
  release: __camel__Manifest.release,
  label: __camel__Manifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["xv"], message: "__Nombre__ solo admite XV años." },
  documentSchema: { draft: __Pascal__DraftSchema, published: __Pascal__PublishedSchema },
  project: project__Pascal__,
  load: () => import("./Invitation"),
  theme: { className: "__slug__-theme", colors: { background: "__paper__", surface: "__paper__", text: "__ink__", muted: "__ink__", primary: "__ink__", accent: "__accent__" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: __camel__Manifest.variant,
    variantLabel: "__Variante__",
    settingsSchema: __Pascal__ProductionSettingsSchema,
    privateSettingsSchema: __Pascal__ProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...__camel__Manifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: __camel__Manifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
