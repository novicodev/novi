import { z } from "zod";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { OrderScopeInputSchema, buildOrderSnapshot } from "@/lib/commercial/order";
import { productionManifestForSelection } from "@/invitations/runtime/productionSettings";
import { commercialPriceEvidence } from "@/lib/commercial/pricing";

/** Synthetic historical evidence only. Never import from application code. */
export function historicalQuote(design: string, variant: string, addons: Parameters<typeof commercialPriceEvidence>[0]) {
  const family = getPortfolioFamily(design)!;
  const item = family.variants.find((entry) => entry.slug === variant)!;
  return { version: 1 as const, design: { id: family.slug, name: family.name }, variant: { id: item.slug, name: item.name }, ...commercialPriceEvidence(addons) };
}

type FixtureScope = Omit<z.input<typeof OrderScopeInputSchema>, "variantSlug" | "delivery">;

/** Explicit Novi fixture: unsupported selections fail, never fall back to Astro. */
export function syntheticNoviOrder(input: FixtureScope) {
  const family = getPortfolioFamily(input.catalogDesignId)!;
  const variantSlug = family.primaryVariant;
  const manifest = productionManifestForSelection(family.slug, variantSlug);
  if (!manifest) throw new Error("Synthetic Novi fixture requires an exact recipe");
  return buildOrderSnapshot({ ...input, variantSlug, delivery: { destination: "novi", release: manifest.release } });
}

/** Explicit, reviewed synthetic Astro delivery, never inferred from a missing recipe. */
export function syntheticAstroOrder(input: FixtureScope) {
  const variantSlug = getPortfolioFamily(input.catalogDesignId)!.primaryVariant;
  return buildOrderSnapshot({ ...input, variantSlug, delivery: { destination: "astro",
    availabilityEvidence: "Synthetic fixture: all selected extras verified for this exact design and variant." } });
}

/** Frozen synthetic legacy snapshot: represents an already agreed order, not a new sale. */
export function historicalOrder(input: Omit<z.input<typeof OrderScopeInputSchema>, "variantSlug" | "delivery">) {
  const price = commercialPriceEvidence(input.confirmedAddonIds);
  // A registered template can be exercised before its family is sold.
  const family = getPortfolioFamily(input.catalogDesignId) ?? { slug: input.catalogDesignId, name: input.catalogDesignId };
  const total = input.agreedTotal ?? price.total;
  const mode = input.paymentMode ?? "full";
  return { version: 1, design: { id: family.slug, name: family.name }, base: price.base, basePrice: price.base.price,
    addons: price.addons, calculatedTotal: price.total, agreedTotal: total,
    adjustmentReason: total === price.total ? null : input.adjustmentReason!, currency: "COP",
    payment: { mode, amount: mode === "half" ? Math.ceil(total / 2) : mode === "custom" ? input.customDeposit! : total } };
}
