import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "cuento-de-hadas",
  variant: "castillo",
  palette: "azul-noche",
  typography: "parisienne-cormorant",
  artwork: "castillo-v1",
});

export const CuentoDeHadasProductionSettingsSchema = schemas.settings;
export const CuentoDeHadasDraftSchema = schemas.draft;
export const CuentoDeHadasPublishedSchema = schemas.published;
export type CuentoDeHadasProductionSettings = z.infer<typeof CuentoDeHadasProductionSettingsSchema>;
export type CuentoDeHadasDraft = z.infer<typeof CuentoDeHadasDraftSchema>;
export type CuentoDeHadasPublished = z.infer<typeof CuentoDeHadasPublishedSchema>;
