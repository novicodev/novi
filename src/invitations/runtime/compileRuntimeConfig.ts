import "server-only";
import type { CompilerResult } from "./compiler/canonical";
import { compileInvitationConfigV1, type CompileInvitationConfigV1Input } from "../templates/shared-runtime/v1/compile";
import { compileRosa, type CompileRosaInput } from "../templates/rosa-ceremonial/v1/compile";
import type { AuthoredRuntimeDraft } from "./authoredConfig";

/** Trusted recipe selection belongs to #278, never inferred from brief/world/slug. */
export type CompileRuntimeConfigInput =
  | { release: { implementationKey: "shared-runtime"; version: 1 }; sources: CompileInvitationConfigV1Input }
  | { release: { implementationKey: "rosa-ceremonial"; version: 1 }; sources: CompileRosaInput };

export function compileRuntimeConfig(input: CompileRuntimeConfigInput): CompilerResult<AuthoredRuntimeDraft> {
  if (input.release.implementationKey === "shared-runtime" && input.release.version === 1 && "brief" in input.sources) {
    return compileInvitationConfigV1(input.sources);
  }
  if (input.release.implementationKey === "rosa-ceremonial" && input.release.version === 1 && "settings" in input.sources) {
    return compileRosa(input.sources);
  }
  return { ok: false, errors: [{ source: "output", code: "INVALID_OUTPUT", message: "Release o fuentes no compatibles." }] };
}
