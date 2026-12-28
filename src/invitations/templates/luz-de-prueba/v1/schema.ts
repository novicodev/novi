import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "luz-de-prueba",
  variant: "amanecer",
  palette: "luz-de-prueba",
  typography: "luz-de-prueba",
  artwork: "amanecer-v1",
});

export const LuzDePruebaProductionSettingsSchema = schemas.settings;
export const LuzDePruebaDraftSchema = schemas.draft;
export const LuzDePruebaPublishedSchema = schemas.published;
export type LuzDePruebaProductionSettings = z.infer<typeof LuzDePruebaProductionSettingsSchema>;
export type LuzDePruebaDraft = z.infer<typeof LuzDePruebaDraftSchema>;
export type LuzDePruebaPublished = z.infer<typeof LuzDePruebaPublishedSchema>;
