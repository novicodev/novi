import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { luzDeGraciaManifest } from "./manifest";
import { projectLuz } from "./project";
import { LuzDraftSchema, LuzProductionSettingsSchema, LuzPublishedSchema } from "./schema";

export const luzDeGraciaV1 = defineTemplate({
  release: luzDeGraciaManifest.release,
  label: luzDeGraciaManifest.label,
  /** Render-only for authoring selectors until sales supports it. */
  selectable: false,
  eventTypes: { values: ["first-communion"], message: "Luz de Gracia requiere un evento de Primera Comunión." },
  documentSchema: { draft: LuzDraftSchema, published: LuzPublishedSchema },
  project: projectLuz,
  load: () => import("./Invitation"),
  theme: {
    className: "luz-de-gracia-theme",
    colors: { background: "#FAF8F2", surface: "#FFFDF8", text: "#34332F", muted: "#756C5B", primary: "#756C5B", accent: "#C2A46D" },
    typography: { body: "Arial, sans-serif", display: "Georgia, serif", script: "cursive" },
  },
  production: {
    variant: luzDeGraciaManifest.variant,
    variantLabel: "Arco eucarístico",
    settingsSchema: LuzProductionSettingsSchema,
    /** The design's own artwork: no client photograph or focal point. */
    privateSettingsSchema: LuzProductionSettingsSchema.extend({ heroAssetId: z.null(), heroFocalPoint: z.literal("center") }).strict(),
    defaults: { ...luzDeGraciaManifest.defaults, heroAssetId: null, heroFocalPoint: "center" },
    heroPhoto: false,
    prefillConfirmation: true,
    supportedCapabilities: luzDeGraciaManifest.supportedCapabilities,
    organizedTransport: false,
    validateProductionAnswers: true,
  },
});
