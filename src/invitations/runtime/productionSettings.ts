import { z } from "zod";
import {
  getProductionTemplate,
  productionTemplateForDesign,
  productionTemplates,
  type ProductionTemplate,
} from "../templates/registry";
import type { RuntimeRelease } from "./types";

type SchemaUnion<T> = [z.ZodType<T>, ...z.ZodType<T>[]];
export type ReleaseProductionSettings = z.output<ProductionTemplate["production"]["settingsSchema"]>;
export type PrivateProductionSettings = z.output<ProductionTemplate["production"]["privateSettingsSchema"]>;

/** Release settings handed to each recipe's compiler. */
export const ReleaseProductionSettingsSchema = z.union(
  productionTemplates.map((definition) => definition.production.settingsSchema) as unknown as SchemaUnion<ReleaseProductionSettings>,
);
/** Private project input; the compiler receives the release settings and scoped media separately. */
export const PrivateProductionSettingsSchema = z.union(
  productionTemplates.map((definition) => definition.production.privateSettingsSchema) as unknown as SchemaUnion<PrivateProductionSettings>,
);

export function defaultProductionSettings(definition: ProductionTemplate): PrivateProductionSettings {
  return { revision: 1, release: definition.release, variant: definition.production.variant, ...definition.production.defaults } as PrivateProductionSettings;
}

function defaultsFor(design: string): PrivateProductionSettings {
  const definition = productionTemplateForDesign(design);
  if (!definition) throw new Error(`No production recipe registered for ${design}`);
  return defaultProductionSettings(definition);
}

/** @deprecated Prefer defaultProductionSettings with the registered definition. */
export const defaultRosaSettings = () => defaultsFor("rosa-ceremonial");
/** @deprecated Prefer defaultProductionSettings with the registered definition. */
export const defaultXvRomanticoSettings = () => defaultsFor("xv-romantico");
/** @deprecated Prefer defaultProductionSettings with the registered definition. */
export const defaultLuzSettings = () => defaultsFor("luz-de-gracia");

/** Release settings of a confirmed private recipe: only the keys its compiler accepts. */
export function releaseSettingsFor(settings: PrivateProductionSettings): ReleaseProductionSettings {
  const definition = getProductionTemplate(settings.release);
  if (!definition) throw new Error("Unregistered production release");
  const keys = Object.keys(definition.production.settingsSchema.shape);
  return ReleaseProductionSettingsSchema.parse(Object.fromEntries(Object.entries(settings).filter(([key]) => keys.includes(key))));
}

export type ProductionRecipe =
  | { status: "shared" | "pending" | "invalid" }
  | { status: "confirmation-required"; settings?: PrivateProductionSettings }
  | { status: "ready"; settings: PrivateProductionSettings };

/** A commercial family never implicitly falls back to the historical Shared adapter. */
export function resolveProductionRecipe(catalogDesignId: string | null, stored: unknown): ProductionRecipe {
  if (!catalogDesignId) return { status: stored == null ? "shared" : "invalid" };
  const definition = productionTemplateForDesign(catalogDesignId);
  if (!definition) return { status: "pending" };
  if (stored == null) {
    return definition.production.prefillConfirmation
      ? { status: "confirmation-required", settings: defaultProductionSettings(definition) }
      : { status: "confirmation-required" };
  }
  const parsed = PrivateProductionSettingsSchema.safeParse(stored);
  return parsed.success && parsed.data.release.implementationKey === catalogDesignId ? { status: "ready", settings: parsed.data } : { status: "invalid" };
}

export type ProductionRecipeSummary = {
  release: ProductionTemplate["release"];
  label: string;
  variant: string;
  supportedCapabilities: readonly string[];
};

/** Exact identity of an existing production recipe; no commercial/default fallback. */
export function productionManifestForSelection(design: string, variant: string, release?: RuntimeRelease): ProductionRecipeSummary | null {
  const definition = productionTemplateForDesign(design);
  if (!definition || definition.production.variant !== variant || (release && (release.implementationKey !== definition.release.implementationKey || release.version !== definition.release.version))) return null;
  return {
    release: definition.release,
    label: definition.label,
    variant: definition.production.variant,
    supportedCapabilities: definition.production.supportedCapabilities,
  };
}
