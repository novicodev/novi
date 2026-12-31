import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "xv-romantico",
  variant: "jardin-floral",
  palette: "rosa-marfil",
  typography: "italianno-playfair",
  artwork: "jardin-floral-v1",
});

export const XvRomanticoProductionSettingsSchema = schemas.settings;
export const XvRomanticoDraftSchema = schemas.draft;
export const XvRomanticoPublishedSchema = schemas.published;
export type XvRomanticoProductionSettings = z.infer<typeof XvRomanticoProductionSettingsSchema>;
export type XvRomanticoDraft = z.infer<typeof XvRomanticoDraftSchema>;
export type XvRomanticoPublished = z.infer<typeof XvRomanticoPublishedSchema>;
