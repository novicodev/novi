import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { hastaLaMedianocheManifest } from "./manifest";
import { projectHastaLaMedianoche } from "./project";
import { HastaLaMedianocheDraftSchema, HastaLaMedianocheProductionSettingsSchema, HastaLaMedianochePublishedSchema } from "./schema";

export const hastaLaMedianocheV1 = defineTemplate({
  release: hastaLaMedianocheManifest.release,
  label: hastaLaMedianocheManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["xv"], message: "Hasta la medianoche solo admite XV años." },
  documentSchema: { draft: HastaLaMedianocheDraftSchema, published: HastaLaMedianochePublishedSchema },
  project: projectHastaLaMedianoche,
  load: () => import("./Invitation"),
  theme: { className: "hasta-la-medianoche-theme", colors: { background: "#14133a", surface: "#14133a", text: "#fff4de", muted: "#fff4de", primary: "#fff4de", accent: "#ffd489" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: hastaLaMedianocheManifest.variant,
    variantLabel: "Medianoche",
    settingsSchema: HastaLaMedianocheProductionSettingsSchema,
    privateSettingsSchema: HastaLaMedianocheProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...hastaLaMedianocheManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: hastaLaMedianocheManifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
