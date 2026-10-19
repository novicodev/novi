import { z } from "zod";
import { RosaProductionSettingsSchema } from "../templates/rosa-ceremonial/v1/schema";
import { rosaCeremonialManifest } from "../templates/rosa-ceremonial/v1/manifest";

/** Private project input; the compiler receives the release settings and scoped media separately. */
export const PrivateProductionSettingsSchema = RosaProductionSettingsSchema.extend({
  heroAssetId: z.uuid().nullable(),
}).strict();
export type PrivateProductionSettings = z.infer<typeof PrivateProductionSettingsSchema>;

export function defaultRosaSettings(): PrivateProductionSettings {
  return { revision: 1, release: rosaCeremonialManifest.release, variant: rosaCeremonialManifest.variant,
    ...rosaCeremonialManifest.defaults, heroAssetId: null };
}

export type ProductionRecipe =
  | { status: "shared" | "pending" | "confirmation-required" | "invalid" }
  | { status: "ready"; settings: PrivateProductionSettings };

/** A commercial family never implicitly falls back to the historical Shared adapter. */
export function resolveProductionRecipe(catalogDesignId: string | null, stored: unknown): ProductionRecipe {
  if (!catalogDesignId) return { status: stored == null ? "shared" : "invalid" };
  if (catalogDesignId !== "rosa-ceremonial") return { status: "pending" };
  if (stored == null) return { status: "confirmation-required" };
  const parsed = PrivateProductionSettingsSchema.safeParse(stored);
  return parsed.success ? { status: "ready", settings: parsed.data } : { status: "invalid" };
}
