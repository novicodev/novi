import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { farolitosManifest } from "./manifest";
import { projectFarolitos } from "./project";
import { FarolitosDraftSchema, FarolitosProductionSettingsSchema, FarolitosPublishedSchema } from "./schema";

export const farolitosV1 = defineTemplate({
  release: farolitosManifest.release,
  label: farolitosManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["xv"], message: "Farolitos solo admite XV años." },
  documentSchema: { draft: FarolitosDraftSchema, published: FarolitosPublishedSchema },
  project: projectFarolitos,
  load: () => import("./Invitation"),
  theme: { className: "farolitos-theme", colors: { background: "#14203a", surface: "#14203a", text: "#fdf1dc", muted: "#fdf1dc", primary: "#fdf1dc", accent: "#ffc46b" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: farolitosManifest.variant,
    variantLabel: "Papel",
    settingsSchema: FarolitosProductionSettingsSchema,
    privateSettingsSchema: FarolitosProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...farolitosManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: farolitosManifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
