import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { daliaCoralManifest } from "./manifest";
import { DaliaCoralDraftSchema, DaliaCoralProductionSettingsSchema, type DaliaCoralDraft, type DaliaCoralProductionSettings } from "./schema";

export type CompileDaliaCoralInput = CanonicalRuntimeInput & { settings: DaliaCoralProductionSettings };

export function compileDaliaCoral(input: CompileDaliaCoralInput): CompilerResult<DaliaCoralDraft> {
  return compileXvTemplate({
    name: "Dalia coral",
    artwork: daliaCoralManifest.artwork.key,
    supportedCapabilities: daliaCoralManifest.supportedCapabilities,
    schemas: { settings: DaliaCoralProductionSettingsSchema, draft: DaliaCoralDraftSchema },
  }, input);
}
