import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { zapatillaDeCristalManifest } from "./manifest";
import { ZapatillaDeCristalDraftSchema, ZapatillaDeCristalProductionSettingsSchema, type ZapatillaDeCristalDraft, type ZapatillaDeCristalProductionSettings } from "./schema";

export type CompileZapatillaDeCristalInput = CanonicalRuntimeInput & { settings: ZapatillaDeCristalProductionSettings };

export function compileZapatillaDeCristal(input: CompileZapatillaDeCristalInput): CompilerResult<ZapatillaDeCristalDraft> {
  return compileXvTemplate({
    name: "Zapatilla de cristal",
    artwork: zapatillaDeCristalManifest.artwork.key,
    supportedCapabilities: zapatillaDeCristalManifest.supportedCapabilities,
    schemas: { settings: ZapatillaDeCristalProductionSettingsSchema, draft: ZapatillaDeCristalDraftSchema },
  }, input);
}
