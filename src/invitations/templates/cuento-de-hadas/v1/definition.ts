import { z } from "zod";
import { defineTemplate } from "../../defineTemplate";
import { cuentoDeHadasManifest } from "./manifest";
import { projectCuentoDeHadas } from "./project";
import { CuentoDeHadasDraftSchema, CuentoDeHadasProductionSettingsSchema, CuentoDeHadasPublishedSchema } from "./schema";

export const cuentoDeHadasV1 = defineTemplate({
  release: cuentoDeHadasManifest.release,
  label: cuentoDeHadasManifest.label,
  // Not offered for manual authoring; production selects it from the order.
  selectable: false,
  eventTypes: { values: ["xv"], message: "Cuento de hadas solo admite XV años." },
  documentSchema: { draft: CuentoDeHadasDraftSchema, published: CuentoDeHadasPublishedSchema },
  project: projectCuentoDeHadas,
  load: () => import("./Invitation"),
  theme: { className: "cuento-de-hadas-theme", colors: { background: "#f6f9fd", surface: "#fffdf8", text: "#1c2f54", muted: "#48607f", primary: "#1c2f54", accent: "#7d5a1c" }, typography: { body: "Georgia, serif", display: "Georgia, serif", script: "cursive" } },
  production: {
    variant: cuentoDeHadasManifest.variant,
    variantLabel: "Castillo",
    settingsSchema: CuentoDeHadasProductionSettingsSchema,
    privateSettingsSchema: CuentoDeHadasProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
    defaults: { ...cuentoDeHadasManifest.defaults, heroAssetId: null },
    heroPhoto: true,
    prefillConfirmation: true,
    supportedCapabilities: cuentoDeHadasManifest.supportedCapabilities,
    organizedTransport: true,
    validateProductionAnswers: false,
  },
});
