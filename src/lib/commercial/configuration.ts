import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { CommercialAddonSelectionSchema, type CommercialAddonId } from "./addons";
import { offeredAddons } from "./eligibility";

export type ConfigurationQuery = Record<string, string | string[] | undefined>;

/** Query state is navigation and request intent, never authorization. */
export function readConfiguration(familySlug: string, query: ConfigurationQuery) {
  const family = getPortfolioFamily(familySlug);
  if (!family || family.requestEnabled === false || family.requestEventTypes.length === 0) return null;
  const variant = family.variants.find((item) => item.slug === query.variant)
    ?? family.variants.find((item) => item.slug === family.primaryVariant)!;
  const raw = query.addons;
  const parsed = CommercialAddonSelectionSchema.safeParse(typeof raw === "string" ? raw.split(",").filter(Boolean) : raw ?? []);
  const requested = parsed.success ? parsed.data : [];
  const addons = requested.filter((id) => offeredAddons(family.slug).some((addon) => addon.id === id));
  const eventType = typeof query.eventType === "string" && family.requestEventTypes.some((type) => type === query.eventType)
    ? query.eventType : family.requestEventTypes.length === 1 ? family.requestEventTypes[0] : undefined;
  return { family, variant, addons, validAddons: parsed.success && addons.length === requested.length, eventType };
}

export function configurationParams(variant: string, addons: readonly CommercialAddonId[], eventType?: string) {
  const params = new URLSearchParams({ variant });
  if (addons.length) params.set("addons", addons.join(","));
  if (eventType) params.set("eventType", eventType);
  return params;
}
