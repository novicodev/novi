import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { nocheEncantadaManifest } from "./manifest";
import { projectNocheEncantada } from "./project";
import { NocheEncantadaDraftSchema, NocheEncantadaProductionSettingsSchema, NocheEncantadaPublishedSchema } from "./schema";

export const nocheEncantadaV1 = defineTemplate({
  release: nocheEncantadaManifest.release,
  label: nocheEncantadaManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["xv"], message: "Noche encantada solo admite XV años." },
  documentSchema: { draft: NocheEncantadaDraftSchema, published: NocheEncantadaPublishedSchema },
  project: projectNocheEncantada,
  load: () => import("./Invitation"),
  theme: { className: "noche-encantada-theme", colors: { background: "#14133a", surface: "#14133a", text: "#fff4de", muted: "#fff4de", primary: "#fff4de", accent: "#ffd489" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: nocheEncantadaManifest.variant,
    variantLabel: "Medianoche",
    settingsSchema: NocheEncantadaProductionSettingsSchema,
    privateSettingsSchema: NocheEncantadaProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...nocheEncantadaManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: nocheEncantadaManifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
