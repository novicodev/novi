import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { zapatillaDeCristalManifest } from "./manifest";
import { projectZapatillaDeCristal } from "./project";
import { ZapatillaDeCristalDraftSchema, ZapatillaDeCristalProductionSettingsSchema, ZapatillaDeCristalPublishedSchema } from "./schema";

export const zapatillaDeCristalV1 = defineTemplate({
  release: zapatillaDeCristalManifest.release,
  label: zapatillaDeCristalManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["xv"], message: "Zapatilla de cristal solo admite XV años." },
  documentSchema: { draft: ZapatillaDeCristalDraftSchema, published: ZapatillaDeCristalPublishedSchema },
  project: projectZapatillaDeCristal,
  load: () => import("./Invitation"),
  theme: { className: "zapatilla-de-cristal-theme", colors: { background: "#14133a", surface: "#14133a", text: "#fff4de", muted: "#fff4de", primary: "#fff4de", accent: "#ffd489" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: zapatillaDeCristalManifest.variant,
    variantLabel: "Medianoche",
    settingsSchema: ZapatillaDeCristalProductionSettingsSchema,
    privateSettingsSchema: ZapatillaDeCristalProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...zapatillaDeCristalManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: zapatillaDeCristalManifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
