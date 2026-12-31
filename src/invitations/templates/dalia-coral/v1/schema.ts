import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "dalia-coral",
  variant: "flor-gigante",
  palette: "dalia-coral",
  typography: "dalia-coral",
  artwork: "flor-gigante-v1",
});

export const DaliaCoralProductionSettingsSchema = schemas.settings;
export const DaliaCoralDraftSchema = schemas.draft;
export const DaliaCoralPublishedSchema = schemas.published;
export type DaliaCoralProductionSettings = z.infer<typeof DaliaCoralProductionSettingsSchema>;
export type DaliaCoralDraft = z.infer<typeof DaliaCoralDraftSchema>;
export type DaliaCoralPublished = z.infer<typeof DaliaCoralPublishedSchema>;
