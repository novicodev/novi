import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { jardinDePapelManifest } from "./manifest";
import { JardinDePapelDraftSchema, JardinDePapelProductionSettingsSchema, type JardinDePapelDraft, type JardinDePapelProductionSettings } from "./schema";

export type CompileJardinDePapelInput = CanonicalRuntimeInput & { settings: JardinDePapelProductionSettings };

export function compileJardinDePapel(input: CompileJardinDePapelInput): CompilerResult<JardinDePapelDraft> {
  return compileXvTemplate({
    name: "Jardín de papel",
    artwork: jardinDePapelManifest.artwork.key,
    supportedCapabilities: jardinDePapelManifest.supportedCapabilities,
    schemas: { settings: JardinDePapelProductionSettingsSchema, draft: JardinDePapelDraftSchema },
  }, input);
}
