import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { vitralManifest } from "./manifest";
import { VitralDraftSchema, VitralProductionSettingsSchema, type VitralDraft, type VitralProductionSettings } from "./schema";

export type CompileVitralInput = CanonicalRuntimeInput & { settings: VitralProductionSettings };

export function compileVitral(input: CompileVitralInput): CompilerResult<VitralDraft> {
  return compileXvTemplate({
    name: "Vitral",
    artwork: vitralManifest.artwork.key,
    supportedCapabilities: vitralManifest.supportedCapabilities,
    schemas: { settings: VitralProductionSettingsSchema, draft: VitralDraftSchema },
  }, input);
}
