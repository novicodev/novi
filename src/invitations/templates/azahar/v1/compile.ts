import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileWeddingTemplate } from "../../weddingRecipe/compile";
import { azaharManifest } from "./manifest";
import { AzaharDraftSchema, AzaharProductionSettingsSchema, type AzaharDraft, type AzaharProductionSettings } from "./schema";

export type CompileAzaharInput = CanonicalRuntimeInput & { settings: AzaharProductionSettings };

export function compileAzahar(input: CompileAzaharInput): CompilerResult<AzaharDraft> {
  return compileWeddingTemplate({
    name: "Azahar",
    artwork: azaharManifest.artwork.key,
    supportedCapabilities: azaharManifest.supportedCapabilities,
    schemas: { settings: AzaharProductionSettingsSchema, draft: AzaharDraftSchema },
  }, input);
}
