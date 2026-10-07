import { describe, expect, it } from "vitest";
import { buildRequestQuote, matchesReviewedQuote } from "./quote";
import { COMMERCIAL_ADDONS } from "./addons";
import { invitationSelectionPrice } from "./pricing";

describe("commercial request quote", () => {
  it("uses canonical prices for base alone and every addon combination", () => {
    for (let mask = 0; mask < 16; mask++) {
      const selected = COMMERCIAL_ADDONS.filter((_, index) => mask & (1 << index)).map(({ id }) => id);
      const quote = buildRequestQuote("vino-editorial", "vino-tipografico", selected);
      expect(quote.total).toBe(invitationSelectionPrice(selected).total);
      expect(quote.total).toBe(quote.base.price + quote.addons.reduce((total, addon) => total + addon.price, 0));
    }
  });
  it("preserves design, variant and individual canonical amounts", () => {
    expect(buildRequestQuote("cielo-floral", "cielo-luminoso", ["music", "animated-envelope"])).toMatchObject({
      version: 1, base: { price: 59900 }, currency: "COP", total: 89700,
      addons: [{ id: "music", price: 9900 }, { id: "animated-envelope", price: 19900 }],
    });
  });
  it("requires review after any commercial evidence changes", () => {
    const quote = buildRequestQuote("vino-editorial", "vino-tipografico", []);
    expect(matchesReviewedQuote(quote, quote)).toBe(true);
    expect(matchesReviewedQuote({ ...quote, total: 1 }, quote)).toBe(false);
    expect(matchesReviewedQuote({ ...quote, base: { ...quote.base, price: 1 } }, quote)).toBe(false);
    expect(matchesReviewedQuote(undefined, quote)).toBe(false);
  });
  it("rejects duplicate addons and incompatible variants", () => {
    expect(() => buildRequestQuote("vino-editorial", "vino-tipografico", ["music", "music"])).toThrow();
    expect(() => buildRequestQuote("vino-editorial", "atardecer", [])).toThrow();
  });
});
