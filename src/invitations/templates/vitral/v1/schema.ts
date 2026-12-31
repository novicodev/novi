import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "vitral",
  variant: "vidriera",
  palette: "vitral",
  typography: "vitral",
  artwork: "vidriera-v1",
});

export const VitralProductionSettingsSchema = schemas.settings;
export const VitralDraftSchema = schemas.draft;
export const VitralPublishedSchema = schemas.published;
export type VitralProductionSettings = z.infer<typeof VitralProductionSettingsSchema>;
export type VitralDraft = z.infer<typeof VitralDraftSchema>;
export type VitralPublished = z.infer<typeof VitralPublishedSchema>;
