import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { nocheEncantadaManifest } from "./manifest";
import { NocheEncantadaDraftSchema, NocheEncantadaProductionSettingsSchema, type NocheEncantadaDraft, type NocheEncantadaProductionSettings } from "./schema";

export type CompileNocheEncantadaInput = CanonicalRuntimeInput & { settings: NocheEncantadaProductionSettings };

export function compileNocheEncantada(input: CompileNocheEncantadaInput): CompilerResult<NocheEncantadaDraft> {
  return compileXvTemplate({
    name: "Noche encantada",
    artwork: nocheEncantadaManifest.artwork.key,
    supportedCapabilities: nocheEncantadaManifest.supportedCapabilities,
    schemas: { settings: NocheEncantadaProductionSettingsSchema, draft: NocheEncantadaDraftSchema },
  }, input);
}
