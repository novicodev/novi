import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { farolitosManifest } from "./manifest";
import { FarolitosDraftSchema, FarolitosProductionSettingsSchema, type FarolitosDraft, type FarolitosProductionSettings } from "./schema";

export type CompileFarolitosInput = CanonicalRuntimeInput & { settings: FarolitosProductionSettings };

export function compileFarolitos(input: CompileFarolitosInput): CompilerResult<FarolitosDraft> {
  return compileXvTemplate({
    name: "Farolitos",
    artwork: farolitosManifest.artwork.key,
    supportedCapabilities: farolitosManifest.supportedCapabilities,
    schemas: { settings: FarolitosProductionSettingsSchema, draft: FarolitosDraftSchema },
  }, input);
}
