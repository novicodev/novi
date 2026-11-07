import { publicAddonIds } from "./delivery";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { CommercialAddonSelectionSchema, type CommercialAddonId } from "./addons";

export type ConfigurationQuery = Record<string, string | string[] | undefined>;

/** Query state is navigation and request intent, never authorization. */
export function readConfiguration(familySlug: string, query: ConfigurationQuery) {
  const family = getPortfolioFamily(familySlug);
  if (!family || family.requestEnabled === false) return null;
  const variant = family.variants.find((item) => item.slug === query.variant)
    ?? family.variants.find((item) => item.slug === family.primaryVariant)!;
  const raw = query.addons;
  const parsed = CommercialAddonSelectionSchema.safeParse(typeof raw === "string" ? raw.split(",").filter(Boolean) : raw ?? []);
  const eventType = typeof query.eventType === "string" && family.requestEventTypes.some((type) => type === query.eventType)
    ? query.eventType : family.requestEventTypes.length === 1 ? family.requestEventTypes[0] : undefined;
  return { family, variant, addons: parsed.success ? parsed.data : [], validAddons: parsed.success && parsed.data.every((id) => publicAddonIds(familySlug, variant.slug).includes(id)), eventType };
}

export function configurationParams(variant: string, addons: readonly CommercialAddonId[], eventType?: string) {
  const params = new URLSearchParams({ variant });
  if (addons.length) params.set("addons", addons.join(","));
  if (eventType) params.set("eventType", eventType);
  return params;
}
