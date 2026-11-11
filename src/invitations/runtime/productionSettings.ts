import { LuzProductionSettingsSchema } from "../templates/luz-de-gracia/v1/schema";
import { luzDeGraciaManifest } from "../templates/luz-de-gracia/v1/manifest";
import { z } from "zod";
import { XvRomanticoProductionSettingsSchema } from "../templates/xv-romantico/v1/schema";
import { xvRomanticoManifest } from "../templates/xv-romantico/v1/manifest";
import { RosaProductionSettingsSchema } from "../templates/rosa-ceremonial/v1/schema";
import { rosaCeremonialManifest } from "../templates/rosa-ceremonial/v1/manifest";

/** Private project input; the compiler receives the release settings and scoped media separately. */
export const ReleaseProductionSettingsSchema = z.union([RosaProductionSettingsSchema, XvRomanticoProductionSettingsSchema, LuzProductionSettingsSchema]);
export const PrivateProductionSettingsSchema = z.union([
  LuzProductionSettingsSchema.extend({ heroAssetId: z.null(), heroFocalPoint: z.literal("center") }).strict(),
  RosaProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
  XvRomanticoProductionSettingsSchema.extend({ heroAssetId: z.uuid().nullable() }).strict(),
]);
export type PrivateProductionSettings = z.infer<typeof PrivateProductionSettingsSchema>;

export function defaultRosaSettings(): PrivateProductionSettings {
  return { revision: 1, release: rosaCeremonialManifest.release, variant: rosaCeremonialManifest.variant,
    ...rosaCeremonialManifest.defaults, heroAssetId: null };
}

export function defaultXvRomanticoSettings(): PrivateProductionSettings {
  return { revision: 1, release: xvRomanticoManifest.release, variant: xvRomanticoManifest.variant, ...xvRomanticoManifest.defaults, heroAssetId: null };
}

export function defaultLuzSettings(): PrivateProductionSettings {
  return { revision: 1, release: luzDeGraciaManifest.release, variant: luzDeGraciaManifest.variant, ...luzDeGraciaManifest.defaults, heroAssetId: null, heroFocalPoint: "center" };
}

export type ProductionRecipe =
  | { status: "shared" | "pending" | "invalid" }
  | { status: "confirmation-required"; settings?: PrivateProductionSettings }
  | { status: "ready"; settings: PrivateProductionSettings };

/** A commercial family never implicitly falls back to the historical Shared adapter. */
export function resolveProductionRecipe(catalogDesignId: string | null, stored: unknown): ProductionRecipe {
  if (!catalogDesignId) return { status: stored == null ? "shared" : "invalid" };
  if (!productionManifestForDesign(catalogDesignId)) return { status: "pending" };
  if (stored == null) return catalogDesignId === "rosa-ceremonial" ? { status: "confirmation-required" } : { status: "confirmation-required", settings: catalogDesignId === "luz-de-gracia" ? defaultLuzSettings() : defaultXvRomanticoSettings() };
  const parsed = PrivateProductionSettingsSchema.safeParse(stored);
  return parsed.success && parsed.data.release.implementationKey === catalogDesignId ? { status: "ready", settings: parsed.data } : { status: "invalid" };
}

function productionManifestForDesign(design: string) {
  return design === rosaCeremonialManifest.release.implementationKey ? rosaCeremonialManifest
    : design === xvRomanticoManifest.release.implementationKey ? xvRomanticoManifest
      : design === luzDeGraciaManifest.release.implementationKey ? luzDeGraciaManifest : null;
}

/** Exact identity of an existing production recipe; no commercial/default fallback. */
export function productionManifestForSelection(design: string, variant: string, release?: { implementationKey: string; version: number }) {
  const manifest = productionManifestForDesign(design);
  if (!manifest || manifest.variant !== variant || (release && (release.implementationKey !== manifest.release.implementationKey || release.version !== manifest.release.version))) return null;
  return manifest;
}
