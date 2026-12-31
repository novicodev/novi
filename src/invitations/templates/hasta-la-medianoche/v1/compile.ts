import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { hastaLaMedianocheManifest } from "./manifest";
import { HastaLaMedianocheDraftSchema, HastaLaMedianocheProductionSettingsSchema, type HastaLaMedianocheDraft, type HastaLaMedianocheProductionSettings } from "./schema";

export type CompileHastaLaMedianocheInput = CanonicalRuntimeInput & { settings: HastaLaMedianocheProductionSettings };

export function compileHastaLaMedianoche(input: CompileHastaLaMedianocheInput): CompilerResult<HastaLaMedianocheDraft> {
  return compileXvTemplate({
    name: "Hasta la medianoche",
    artwork: hastaLaMedianocheManifest.artwork.key,
    supportedCapabilities: hastaLaMedianocheManifest.supportedCapabilities,
    schemas: { settings: HastaLaMedianocheProductionSettingsSchema, draft: HastaLaMedianocheDraftSchema },
  }, input);
}
