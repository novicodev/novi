import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { xvRomanticoManifest } from "./manifest";
import { projectXvRomantico } from "./project";
import { XvRomanticoDraftSchema, XvRomanticoProductionSettingsSchema, XvRomanticoPublishedSchema } from "./schema";

export const xvRomanticoV1 = defineTemplate({
  release: xvRomanticoManifest.release,
  label: xvRomanticoManifest.label,
  documentSchema: { draft: XvRomanticoDraftSchema, published: XvRomanticoPublishedSchema },
  project: projectXvRomantico,
  load: () => import("./Invitation"),
  theme: { className: "xv-romantico-theme", colors: { background: "#fffafd", surface: "#fffafd", text: "#62485d", muted: "#62485d", primary: "#765a72", accent: "#765a72" }, typography: { body: "Arial, sans-serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: xvRomanticoManifest.variant,
    variantLabel: "Jardín floral",
    settingsSchema: XvRomanticoProductionSettingsSchema,
    privateSettingsSchema: XvRomanticoProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...xvRomanticoManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: xvRomanticoManifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
