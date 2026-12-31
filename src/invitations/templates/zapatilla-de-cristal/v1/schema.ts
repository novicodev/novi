import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "zapatilla-de-cristal",
  variant: "medianoche",
  palette: "zapatilla-de-cristal",
  typography: "zapatilla-de-cristal",
  artwork: "medianoche-v1",
});

export const ZapatillaDeCristalProductionSettingsSchema = schemas.settings;
export const ZapatillaDeCristalDraftSchema = schemas.draft;
export const ZapatillaDeCristalPublishedSchema = schemas.published;
export type ZapatillaDeCristalProductionSettings = z.infer<typeof ZapatillaDeCristalProductionSettingsSchema>;
export type ZapatillaDeCristalDraft = z.infer<typeof ZapatillaDeCristalDraftSchema>;
export type ZapatillaDeCristalPublished = z.infer<typeof ZapatillaDeCristalPublishedSchema>;
