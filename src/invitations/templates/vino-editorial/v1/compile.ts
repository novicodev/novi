import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { vinoEditorialManifest } from "./manifest";
import { VinoEditorialDraftSchema, VinoEditorialProductionSettingsSchema, type VinoEditorialDraft, type VinoEditorialProductionSettings } from "./schema";

export type CompileVinoEditorialInput = CanonicalRuntimeInput & { settings: VinoEditorialProductionSettings };

export function compileVinoEditorial(input: CompileVinoEditorialInput): CompilerResult<VinoEditorialDraft> {
  return compileXvTemplate({
    name: "Moño rosa",
    artwork: vinoEditorialManifest.artwork.key,
    supportedCapabilities: vinoEditorialManifest.supportedCapabilities,
    schemas: { settings: VinoEditorialProductionSettingsSchema, draft: VinoEditorialDraftSchema },
  }, input);
}
