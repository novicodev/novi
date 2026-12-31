import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate } from "../../xvRecipe/compile";
import { __camel__Manifest } from "./manifest";
import { __Pascal__DraftSchema, __Pascal__ProductionSettingsSchema, type __Pascal__Draft, type __Pascal__ProductionSettings } from "./schema";

export type Compile__Pascal__Input = CanonicalRuntimeInput & { settings: __Pascal__ProductionSettings };

export function compile__Pascal__(input: Compile__Pascal__Input): CompilerResult<__Pascal__Draft> {
  return compileXvTemplate({
    name: "__Nombre__",
    artwork: __camel__Manifest.artwork.key,
    supportedCapabilities: __camel__Manifest.supportedCapabilities,
    schemas: { settings: __Pascal__ProductionSettingsSchema, draft: __Pascal__DraftSchema },
  }, input);
}
