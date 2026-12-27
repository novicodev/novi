import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "__slug__",
  variant: "__variante__",
  palette: "__slug__",
  typography: "__slug__",
  artwork: "__variante__-v1",
});

export const __Pascal__ProductionSettingsSchema = schemas.settings;
export const __Pascal__DraftSchema = schemas.draft;
export const __Pascal__PublishedSchema = schemas.published;
export type __Pascal__ProductionSettings = z.infer<typeof __Pascal__ProductionSettingsSchema>;
export type __Pascal__Draft = z.infer<typeof __Pascal__DraftSchema>;
export type __Pascal__Published = z.infer<typeof __Pascal__PublishedSchema>;
