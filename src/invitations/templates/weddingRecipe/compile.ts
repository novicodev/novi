import "server-only";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import { compileXvTemplate, type XvTemplate } from "../xvRecipe/compile";

/** The same confirmed facts as any order, plus what only a wedding answers. */
export function compileWeddingTemplate<Settings extends Parameters<typeof compileXvTemplate>[1]["settings"], Draft>(
  template: Omit<XvTemplate<Settings, Draft>, "extraContent">,
  input: CanonicalRuntimeInput & { settings: Settings },
): CompilerResult<Draft> {
  return compileXvTemplate({ ...template, extraContent: ({ wedding }) => (wedding?.presence === "present" ? { wedding: wedding.value } : {}) }, input);
}
