import type { z } from "zod";
import { defineWeddingSchemas } from "../../weddingRecipe/schema";

const schemas = defineWeddingSchemas({
  key: "olivo",
  variant: "papeleria",
  palette: "olivo",
  typography: "olivo",
  artwork: "papeleria-v1",
});

export const OlivoProductionSettingsSchema = schemas.settings;
export const OlivoDraftSchema = schemas.draft;
export const OlivoPublishedSchema = schemas.published;
export type OlivoProductionSettings = z.infer<typeof OlivoProductionSettingsSchema>;
export type OlivoDraft = z.infer<typeof OlivoDraftSchema>;
export type OlivoPublished = z.infer<typeof OlivoPublishedSchema>;
