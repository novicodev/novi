import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileWeddingTemplate } from "../../weddingRecipe/compile";
import { olivoManifest } from "./manifest";
import { OlivoDraftSchema, OlivoProductionSettingsSchema, type OlivoDraft, type OlivoProductionSettings } from "./schema";

export type CompileOlivoInput = CanonicalRuntimeInput & { settings: OlivoProductionSettings };

export function compileOlivo(input: CompileOlivoInput): CompilerResult<OlivoDraft> {
  return compileWeddingTemplate({
    name: "Olivo",
    artwork: olivoManifest.artwork.key,
    supportedCapabilities: olivoManifest.supportedCapabilities,
    schemas: { settings: OlivoProductionSettingsSchema, draft: OlivoDraftSchema },
  }, input);
}
