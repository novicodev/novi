import type { z } from "zod";
import { defineWeddingSchemas } from "../../weddingRecipe/schema";

const schemas = defineWeddingSchemas({
  key: "azahar",
  variant: "tallada",
  palette: "azahar",
  typography: "azahar",
  artwork: "tallada-v1",
});

export const AzaharProductionSettingsSchema = schemas.settings;
export const AzaharDraftSchema = schemas.draft;
export const AzaharPublishedSchema = schemas.published;
export type AzaharProductionSettings = z.infer<typeof AzaharProductionSettingsSchema>;
export type AzaharDraft = z.infer<typeof AzaharDraftSchema>;
export type AzaharPublished = z.infer<typeof AzaharPublishedSchema>;
