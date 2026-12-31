import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "hasta-la-medianoche",
  variant: "medianoche",
  palette: "hasta-la-medianoche",
  typography: "hasta-la-medianoche",
  artwork: "medianoche-v1",
});

export const HastaLaMedianocheProductionSettingsSchema = schemas.settings;
export const HastaLaMedianocheDraftSchema = schemas.draft;
export const HastaLaMedianochePublishedSchema = schemas.published;
export type HastaLaMedianocheProductionSettings = z.infer<typeof HastaLaMedianocheProductionSettingsSchema>;
export type HastaLaMedianocheDraft = z.infer<typeof HastaLaMedianocheDraftSchema>;
export type HastaLaMedianochePublished = z.infer<typeof HastaLaMedianochePublishedSchema>;
