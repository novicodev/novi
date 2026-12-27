import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "jardin-de-papel",
  variant: "recorte",
  palette: "jardin-de-papel",
  typography: "jardin-de-papel",
  artwork: "recorte-v1",
});

export const JardinDePapelProductionSettingsSchema = schemas.settings;
export const JardinDePapelDraftSchema = schemas.draft;
export const JardinDePapelPublishedSchema = schemas.published;
export type JardinDePapelProductionSettings = z.infer<typeof JardinDePapelProductionSettingsSchema>;
export type JardinDePapelDraft = z.infer<typeof JardinDePapelDraftSchema>;
export type JardinDePapelPublished = z.infer<typeof JardinDePapelPublishedSchema>;
