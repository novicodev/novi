import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { cuentoDeHadasManifest } from "./manifest";
import { CuentoDeHadasDraftSchema, CuentoDeHadasProductionSettingsSchema, type CuentoDeHadasDraft, type CuentoDeHadasProductionSettings } from "./schema";

export type CompileCuentoDeHadasInput = CanonicalRuntimeInput & { settings: CuentoDeHadasProductionSettings };

export function compileCuentoDeHadas(input: CompileCuentoDeHadasInput): CompilerResult<CuentoDeHadasDraft> {
  return compileXvTemplate({
    name: "Cuento de hadas",
    artwork: cuentoDeHadasManifest.artwork.key,
    supportedCapabilities: cuentoDeHadasManifest.supportedCapabilities,
    schemas: { settings: CuentoDeHadasProductionSettingsSchema, draft: CuentoDeHadasDraftSchema },
  }, input);
}
