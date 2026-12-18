import type { ComponentType } from "react";
import type { z } from "zod";
import type { CanonicalRuntimeInput, CompilerResult } from "@/invitations/runtime/compiler/canonical";
import type { InvitationTheme } from "@/invitations/runtime/theme";
import type { InvitationGuest, RuntimeRelease, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";

/** Exact persisted identity: `implementationKey@version`. */
export type TemplateId<R extends RuntimeRelease = RuntimeRelease> = `${R["implementationKey"]}@${R["version"]}`;

export function templateId<R extends RuntimeRelease>(release: R): TemplateId<R> {
  return `${release.implementationKey}@${release.version}` as TemplateId<R>;
}

export type TemplateProjectionInput<Document> = {
  config: Document;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
};

/** Shared shape of every release's private project settings. */
type ProductionSettingsBase = {
  revision: number;
  release: RuntimeRelease;
  variant: string;
  heroAssetId: string | null;
  heroFocalPoint: "center" | "top" | "bottom";
};

/**
 * Confirmed production recipe (#278). Absent for releases that are not chosen
 * from a commercial family, such as the historical Shared adapter.
 */
export type TemplateProduction<
  SettingsSchema extends z.ZodObject = z.ZodObject,
  PrivateSchema extends z.ZodType<ProductionSettingsBase> = z.ZodType<ProductionSettingsBase>,
> = {
  variant: string;
  /** Operator-facing name of the confirmed variant. */
  variantLabel: string;
  /** Release settings handed to the compiler. */
  settingsSchema: SettingsSchema;
  /** Persisted `projects.production_settings`: release settings plus authorized media. */
  privateSettingsSchema: PrivateSchema;
  /** Everything except revision, release and variant for a new confirmation. */
  defaults: Omit<z.output<PrivateSchema>, "revision" | "release" | "variant">;
  /** Whether the operator chooses an authorized photograph and its focus. */
  heroPhoto: boolean;
  /** Prefill the recipe before explicit operator confirmation. */
  prefillConfirmation: boolean;
  /** Technical capabilities this release executes. */
  supportedCapabilities: readonly string[];
  /** Whether the design shows organized transport. */
  organizedTransport: boolean;
  /** Validate the event-type production questionnaire before compiling. */
  validateProductionAnswers: boolean;
};

/**
 * Client-safe description of one template version. It must not import a
 * compiler or server-only code: compilers are registered in `builders.ts`.
 */
export type TemplateDefinitionInput<
  Release extends RuntimeRelease,
  DraftSchema extends z.ZodType,
  PublishedSchema extends z.ZodType,
  Data,
  Production extends TemplateProduction | null,
> = {
  release: Release;
  label: string;
  /** False keeps an old or unsold version render-only for existing snapshots. */
  selectable?: boolean;
  /** Restricts production to these event types; omitted means unrestricted. */
  eventTypes?: { values: readonly string[]; message: string };
  documentSchema: { draft: DraftSchema; published: PublishedSchema };
  project: (input: TemplateProjectionInput<z.output<DraftSchema> | z.output<PublishedSchema>>) => Data;
  load: () => Promise<{ default: ComponentType<{ data: Data }> }>;
  theme: InvitationTheme;
  production: Production;
  /**
   * Accept pre-authored documents (legacy InvitationData and the transitional
   * Shared facts document) under this release. Only the historical Shared
   * adapter does; authored releases require their exact schema.
   */
  legacyDocuments?: boolean;
};

export type TemplateDefinition<
  Release extends RuntimeRelease = RuntimeRelease,
  DraftSchema extends z.ZodType = z.ZodType,
  PublishedSchema extends z.ZodType = z.ZodType,
  Data = unknown,
  Production extends TemplateProduction | null = TemplateProduction | null,
> = TemplateDefinitionInput<Release, DraftSchema, PublishedSchema, Data, Production> & {
  id: TemplateId<Release>;
  selectable: boolean;
  legacyDocuments: boolean;
};

export function defineTemplate<
  const Release extends RuntimeRelease,
  DraftSchema extends z.ZodType,
  PublishedSchema extends z.ZodType,
  Data,
  Production extends TemplateProduction | null,
>(
  definition: TemplateDefinitionInput<Release, DraftSchema, PublishedSchema, Data, Production>,
): TemplateDefinition<Release, DraftSchema, PublishedSchema, Data, Production> {
  return {
    ...definition,
    id: templateId(definition.release),
    selectable: definition.selectable ?? true,
    legacyDocuments: definition.legacyDocuments ?? false,
  };
}

/**
 * Server-only compiler of one template version. `accepts` keeps a release
 * from compiling another template's sources.
 */
export type TemplateBuild<Sources, Draft, Settings = never> = {
  accepts: (sources: unknown) => sources is Sources;
  compile: (sources: Sources) => CompilerResult<Draft>;
  /** Production recipes adapt the shared canonical sources to their compiler input. */
  fromCanonical?: (sources: CanonicalRuntimeInput, settings: Settings) => Sources;
};

export function defineBuild<Sources, Draft, Settings = never>(
  build: TemplateBuild<Sources, Draft, Settings>,
): TemplateBuild<Sources, Draft, Settings> {
  return build;
}

/** Structural constraint for the builders map; each entry keeps its exact types. */
export type AnyTemplateBuild = {
  accepts: (sources: unknown) => boolean;
  compile: (sources: never) => CompilerResult<unknown>;
  fromCanonical?: (sources: CanonicalRuntimeInput, settings: never) => unknown;
};
