import { compileLuz, type CompileLuzInput } from "../templates/luz-de-gracia/v1/compile";
import "server-only";
import { compileXvRomantico, type CompileXvRomanticoInput } from "../templates/xv-romantico/v1/compile";
import type { CompilerResult } from "./compiler/canonical";
import { compileInvitationConfigV1, type CompileInvitationConfigV1Input } from "../templates/shared-runtime/v1/compile";
import { compileRosa, type CompileRosaInput } from "../templates/rosa-ceremonial/v1/compile";
import type { AuthoredRuntimeDraft } from "./authoredConfig";

/** Trusted recipe selection belongs to #278, never inferred from brief/world/slug. */
export type CompileRuntimeConfigInput =
  | { release: { implementationKey: "luz-de-gracia"; version: 1 }; sources: CompileLuzInput }
  | { release: { implementationKey: "xv-romantico"; version: 1 }; sources: CompileXvRomanticoInput }
  | { release: { implementationKey: "shared-runtime"; version: 1 }; sources: CompileInvitationConfigV1Input }
  | { release: { implementationKey: "rosa-ceremonial"; version: 1 }; sources: CompileRosaInput };

export function compileRuntimeConfig(input: CompileRuntimeConfigInput): CompilerResult<AuthoredRuntimeDraft> {
  if (input.release.implementationKey === "luz-de-gracia" && input.release.version === 1 && "facts" in input.sources && input.sources.settings.release.implementationKey === "luz-de-gracia") return compileLuz(input.sources);
  if (input.release.implementationKey === "xv-romantico" && input.release.version === 1 && "settings" in input.sources && input.sources.settings.release.implementationKey === "xv-romantico") {
    return compileXvRomantico(input.sources as CompileXvRomanticoInput);
  }
  if (input.release.implementationKey === "shared-runtime" && input.release.version === 1 && "brief" in input.sources) {
    return compileInvitationConfigV1(input.sources);
  }
  if (input.release.implementationKey === "rosa-ceremonial" && input.release.version === 1 && "settings" in input.sources) {
    return compileRosa(input.sources as CompileRosaInput);
  }
  return { ok: false, errors: [{ source: "output", code: "INVALID_OUTPUT", message: "Release o fuentes no compatibles." }] };
}
