import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { luzDePruebaManifest } from "./manifest";
import { LuzDePruebaDraftSchema, LuzDePruebaProductionSettingsSchema, type LuzDePruebaDraft, type LuzDePruebaProductionSettings } from "./schema";

export type CompileLuzDePruebaInput = CanonicalRuntimeInput & { settings: LuzDePruebaProductionSettings };

export function compileLuzDePrueba(input: CompileLuzDePruebaInput): CompilerResult<LuzDePruebaDraft> {
  return compileXvTemplate({
    name: "Luz de prueba",
    artwork: luzDePruebaManifest.artwork.key,
    supportedCapabilities: luzDePruebaManifest.supportedCapabilities,
    schemas: { settings: LuzDePruebaProductionSettingsSchema, draft: LuzDePruebaDraftSchema },
  }, input);
}
