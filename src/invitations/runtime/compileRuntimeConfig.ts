import "server-only";
import { templateBuilders, type TemplateBuilders } from "../templates/builders";
import { getProductionTemplate, getTemplateDefinition, type RegisteredTemplate } from "../templates/registry";
import type { CanonicalRuntimeInput, CompilerResult } from "./compiler/canonical";
import type { AuthoredRuntimeDraft } from "./authoredConfig";
import type { ReleaseProductionSettings } from "./productionSettings";

type SourcesOf<Id extends keyof TemplateBuilders> = Parameters<TemplateBuilders[Id]["compile"]>[0];

/** Trusted recipe selection belongs to #278, never inferred from brief/world/slug. */
export type CompileRuntimeConfigInput = {
  [Id in keyof TemplateBuilders]: {
    release: Extract<RegisteredTemplate, { id: Id }>["release"];
    sources: SourcesOf<Id>;
  };
}[keyof TemplateBuilders];

const UNSUPPORTED: CompilerResult<never> = {
  ok: false,
  errors: [{ source: "output", code: "INVALID_OUTPUT", message: "Release o fuentes no compatibles." }],
};

/** Exact release lookup; sources must belong to that release's compiler. */
export function compileRuntimeConfig(input: CompileRuntimeConfigInput): CompilerResult<AuthoredRuntimeDraft> {
  const definition = getTemplateDefinition(input.release);
  if (!definition) return UNSUPPORTED;
  const build = templateBuilders[definition.id];
  if (!build.accepts(input.sources)) return UNSUPPORTED;
  return (build.compile as (sources: unknown) => CompilerResult<AuthoredRuntimeDraft>)(input.sources);
}

/** Compiles a confirmed production recipe from the shared canonical sources. */
export function compileProductionRecipe(
  sources: CanonicalRuntimeInput,
  settings: ReleaseProductionSettings,
): CompilerResult<AuthoredRuntimeDraft> {
  const definition = getProductionTemplate(settings.release);
  const build = definition ? templateBuilders[definition.id] : null;
  if (!build || !("fromCanonical" in build)) return UNSUPPORTED;
  const fromCanonical = build.fromCanonical as (sources: CanonicalRuntimeInput, settings: ReleaseProductionSettings) => unknown;
  return compileRuntimeConfig({ release: settings.release, sources: fromCanonical(sources, settings) } as CompileRuntimeConfigInput);
}
