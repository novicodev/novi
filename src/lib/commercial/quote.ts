import { designEligibilityError, offeredAddons } from "./eligibility";
import { z } from "zod";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { type CommercialAddonId, COMMERCIAL_ADDON_IDS, CommercialAddonSelectionSchema } from "./addons";
import { commercialPriceEvidence } from "./pricing";

const amount = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const identity = z.object({ id: z.string().min(1).max(100), name: z.string().min(1).max(200) }).strict();
const priceLine = identity.extend({ price: amount, currency: z.literal("COP") }).strict();

/** Validation checks shape only. The action compares all fields to its own catalog. */
export const RequestQuoteSchema = z.object({
  version: z.literal(1),
  design: identity,
  variant: identity,
  base: priceLine,
  addons: z.array(priceLine.extend({ id: z.enum(COMMERCIAL_ADDON_IDS) })).max(4),
  currency: z.literal("COP"),
  total: amount,
}).strict();

export type RequestQuote = z.infer<typeof RequestQuoteSchema>;

export function buildRequestQuote(familySlug: string, variantSlug: string, addons: readonly CommercialAddonId[]): RequestQuote {
  const family = getPortfolioFamily(familySlug);
  const variant = family?.variants.find((item) => item.slug === variantSlug);
  if (!family || !variant || designEligibilityError(familySlug, variantSlug)) throw new Error("Invalid commercial selection");
  CommercialAddonSelectionSchema.parse(addons);
  const offered = offeredAddons(familySlug);
  if (addons.some((id) => !offered.some((addon) => addon.id === id))) throw new Error("Invalid commercial selection");
  return {
    version: 1,
    design: { id: family.slug, name: family.name },
    variant: { id: variant.slug, name: variant.name },
    ...commercialPriceEvidence(family.slug, addons),
  };
}

export function matchesReviewedQuote(reviewed: unknown, current: RequestQuote): boolean {
  const parsed = RequestQuoteSchema.safeParse(reviewed);
  return parsed.success && JSON.stringify(parsed.data) === JSON.stringify(RequestQuoteSchema.parse(current));
}
