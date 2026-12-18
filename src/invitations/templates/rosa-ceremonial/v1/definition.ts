import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { rosaCeremonialManifest } from "./manifest";
import { projectRosa } from "./project";
import { RosaDraftSchema, RosaProductionSettingsSchema, RosaPublishedSchema } from "./schema";

export const rosaCeremonialV1 = defineTemplate({
  release: rosaCeremonialManifest.release,
  label: rosaCeremonialManifest.label,
  documentSchema: { draft: RosaDraftSchema, published: RosaPublishedSchema },
  project: projectRosa,
  load: () => import("./Invitation"),
  theme: {
    className: "rosa-ceremonial-theme",
    colors: { background: "#fffaf5", surface: "#fffaf5", text: "#62485d", muted: "#62485d", primary: "#72566e", accent: "#72566e" },
    typography: { body: "Arial, sans-serif", display: "Georgia, serif", script: "cursive" },
  },
  production: {
    variant: rosaCeremonialManifest.variant,
    variantLabel: "Tul floral",
    settingsSchema: RosaProductionSettingsSchema,
    privateSettingsSchema: RosaProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...rosaCeremonialManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    /** Rosa requires explicit operator confirmation rather than assigning defaults. */
    prefillConfirmation: false,
    supportedCapabilities: rosaCeremonialManifest.supportedCapabilities,
    organizedTransport: false,
    validateProductionAnswers: false,
  },
});
