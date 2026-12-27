import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { hiloAzulManifest } from "./manifest";
import { HiloAzulDraftSchema, HiloAzulProductionSettingsSchema, type HiloAzulDraft, type HiloAzulProductionSettings } from "./schema";

export type CompileHiloAzulInput = CanonicalRuntimeInput & { settings: HiloAzulProductionSettings };

export function compileHiloAzul(input: CompileHiloAzulInput): CompilerResult<HiloAzulDraft> {
  return compileXvTemplate({
    name: "Hilo azul",
    artwork: hiloAzulManifest.artwork.key,
    supportedCapabilities: hiloAzulManifest.supportedCapabilities,
    schemas: { settings: HiloAzulProductionSettingsSchema, draft: HiloAzulDraftSchema },
  }, input);
}
