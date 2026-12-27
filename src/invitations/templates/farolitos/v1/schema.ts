import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "farolitos",
  variant: "papel",
  palette: "farolitos",
  typography: "farolitos",
  artwork: "papel-v1",
});

export const FarolitosProductionSettingsSchema = schemas.settings;
export const FarolitosDraftSchema = schemas.draft;
export const FarolitosPublishedSchema = schemas.published;
export type FarolitosProductionSettings = z.infer<typeof FarolitosProductionSettingsSchema>;
export type FarolitosDraft = z.infer<typeof FarolitosDraftSchema>;
export type FarolitosPublished = z.infer<typeof FarolitosPublishedSchema>;
