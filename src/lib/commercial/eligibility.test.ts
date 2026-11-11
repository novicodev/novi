import { describe, expect, it } from "vitest";
import { portfolioFamilies } from "@/lib/portfolio/catalog";
import { designEligibilityError } from "./eligibility";
import { OrderScopeSchema } from "./order";
import { buildRequestQuote } from "./quote";

describe("catalog eligibility policy", () => {
  it("treats absent requestEnabled as enabled and rejects unknown or foreign variants", () => {
    expect(designEligibilityError("jardin-encantado", "atardecer", "boda")).toBeNull();
    expect(designEligibilityError("unknown", "atardecer", "boda")).not.toBeNull();
    expect(designEligibilityError("jardin-encantado", "luna-violeta", "xv")).not.toBeNull();
  });
  it("rejects an empty event list in requests, quotes and new orders without inferring production support", () => {
    const family = portfolioFamilies.find((item) => item.slug === "jardin-encantado")!;
    const original = family.requestEventTypes;
    try {
      family.requestEventTypes = [];
      expect(designEligibilityError(family.slug, "atardecer", "xv")).not.toBeNull();
      expect(() => buildRequestQuote(family.slug, "atardecer", [])).toThrow();
      expect(OrderScopeSchema.safeParse({ eventName: "Synthetic", catalogDesignId: family.slug, variantSlug: "atardecer",
        confirmedAddonIds: [], delivery: { destination: "astro" } }).success).toBe(false);
    } finally { family.requestEventTypes = original; }
  });
});
