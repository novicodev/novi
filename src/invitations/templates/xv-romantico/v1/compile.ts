import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { xvRomanticoManifest } from "./manifest";
import { XvRomanticoDraftSchema, XvRomanticoProductionSettingsSchema, type XvRomanticoDraft, type XvRomanticoProductionSettings } from "./schema";

/** Private confirmed recipe; assets remain a separate scoped source. */
export type CompileXvRomanticoInput = CanonicalRuntimeInput & { settings: XvRomanticoProductionSettings };

export function compileXvRomantico(input: CompileXvRomanticoInput): CompilerResult<XvRomanticoDraft> {
  return compileXvTemplate({
    name: "XV romántico",
    artwork: xvRomanticoManifest.artwork.key,
    supportedCapabilities: xvRomanticoManifest.supportedCapabilities,
    schemas: { settings: XvRomanticoProductionSettingsSchema, draft: XvRomanticoDraftSchema },
  }, input);
}
