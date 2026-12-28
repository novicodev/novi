import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "medianoche",
  variant: "cristal",
  palette: "medianoche",
  typography: "medianoche",
  artwork: "cristal-v1",
});

export const MedianocheProductionSettingsSchema = schemas.settings;
export const MedianocheDraftSchema = schemas.draft;
export const MedianochePublishedSchema = schemas.published;
export type MedianocheProductionSettings = z.infer<typeof MedianocheProductionSettingsSchema>;
export type MedianocheDraft = z.infer<typeof MedianocheDraftSchema>;
export type MedianochePublished = z.infer<typeof MedianochePublishedSchema>;
