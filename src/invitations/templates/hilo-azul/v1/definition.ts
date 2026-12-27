import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { hiloAzulManifest } from "./manifest";
import { projectHiloAzul } from "./project";
import { HiloAzulDraftSchema, HiloAzulProductionSettingsSchema, HiloAzulPublishedSchema } from "./schema";

export const hiloAzulV1 = defineTemplate({
  release: hiloAzulManifest.release,
  label: hiloAzulManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["xv"], message: "Hilo azul solo admite XV años." },
  documentSchema: { draft: HiloAzulDraftSchema, published: HiloAzulPublishedSchema },
  project: projectHiloAzul,
  load: () => import("./Invitation"),
  theme: { className: "hilo-azul-theme", colors: { background: "#143c69", surface: "#f1f4f5", text: "#0b2747", muted: "#143c69", primary: "#0b2747", accent: "#d3203b" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: hiloAzulManifest.variant,
    variantLabel: "Bordado",
    settingsSchema: HiloAzulProductionSettingsSchema,
    privateSettingsSchema: HiloAzulProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...hiloAzulManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: hiloAzulManifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
