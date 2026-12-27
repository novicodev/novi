import type { z } from "zod";
import { defineXvSchemas } from "../../xvRecipe/schema";

const schemas = defineXvSchemas({
  key: "hilo-azul",
  variant: "bordado",
  palette: "cianotipo",
  typography: "playball-gabriela",
  artwork: "bordado-v1",
});

export const HiloAzulProductionSettingsSchema = schemas.settings;
export const HiloAzulDraftSchema = schemas.draft;
export const HiloAzulPublishedSchema = schemas.published;
export type HiloAzulProductionSettings = z.infer<typeof HiloAzulProductionSettingsSchema>;
export type HiloAzulDraft = z.infer<typeof HiloAzulDraftSchema>;
export type HiloAzulPublished = z.infer<typeof HiloAzulPublishedSchema>;
