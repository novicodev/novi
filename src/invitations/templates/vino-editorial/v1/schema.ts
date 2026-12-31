import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "vino-editorial",
  variant: "vino-tipografico",
  palette: "rosa-saten",
  typography: "italianno-playfair",
  artwork: "mono-saten-v1",
});

export const VinoEditorialProductionSettingsSchema = schemas.settings;
export const VinoEditorialDraftSchema = schemas.draft;
export const VinoEditorialPublishedSchema = schemas.published;
export type VinoEditorialProductionSettings = z.infer<typeof VinoEditorialProductionSettingsSchema>;
export type VinoEditorialDraft = z.infer<typeof VinoEditorialDraftSchema>;
export type VinoEditorialPublished = z.infer<typeof VinoEditorialPublishedSchema>;
