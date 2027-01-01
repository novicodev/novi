import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "noche-encantada",
  variant: "medianoche",
  palette: "noche-encantada",
  typography: "noche-encantada",
  artwork: "medianoche-v1",
});

export const NocheEncantadaProductionSettingsSchema = schemas.settings;
export const NocheEncantadaDraftSchema = schemas.draft;
export const NocheEncantadaPublishedSchema = schemas.published;
export type NocheEncantadaProductionSettings = z.infer<typeof NocheEncantadaProductionSettingsSchema>;
export type NocheEncantadaDraft = z.infer<typeof NocheEncantadaDraftSchema>;
export type NocheEncantadaPublished = z.infer<typeof NocheEncantadaPublishedSchema>;
