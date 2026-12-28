import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { medianocheManifest } from "./manifest";
import { MedianocheDraftSchema, MedianocheProductionSettingsSchema, type MedianocheDraft, type MedianocheProductionSettings } from "./schema";

export type CompileMedianocheInput = CanonicalRuntimeInput & { settings: MedianocheProductionSettings };

export function compileMedianoche(input: CompileMedianocheInput): CompilerResult<MedianocheDraft> {
  return compileXvTemplate({
    name: "El baile de medianoche",
    artwork: medianocheManifest.artwork.key,
    supportedCapabilities: medianocheManifest.supportedCapabilities,
    schemas: { settings: MedianocheProductionSettingsSchema, draft: MedianocheDraftSchema },
  }, input);
}
