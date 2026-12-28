import { describe, expect, it } from "vitest";
import { buildRequestQuote, matchesReviewedQuote } from "./quote";
import { COMMERCIAL_ADDONS } from "./addons";
import { invitationSelectionPrice } from "./pricing";

describe("commercial request quote", () => {
  it("prices all valid request intentions without promising production", () => {
    for (let mask = 0; mask < 16; mask++) {
      const selected = COMMERCIAL_ADDONS.filter((_, index) => mask & (1 << index)).map(({ id }) => id);
      const quote = buildRequestQuote("vino-editorial", "vino-tipografico", selected);
      expect(quote.total).toBe(invitationSelectionPrice("vino-editorial", selected).total);
      expect(quote.total).toBe(quote.base.price + quote.addons.reduce((total, addon) => total + addon.price, 0));
    }
  });
  it("preserves design, variant and individual canonical amounts", () => {
    expect(buildRequestQuote("rosa-ceremonial", "tul-floral", ["novi-rsvp"])).toMatchObject({
      version: 1, base: { price: 59900 }, currency: "COP", total: 89800,
      addons: [{ id: "novi-rsvp", price: 29900 }],
    });
  });
  it("requires review after any commercial evidence changes", () => {
    const quote = buildRequestQuote("vino-editorial", "vino-tipografico", []);
    expect(matchesReviewedQuote(quote, quote)).toBe(true);
    expect(matchesReviewedQuote({ ...quote, total: 1 }, quote)).toBe(false);
    expect(matchesReviewedQuote({ ...quote, base: { ...quote.base, price: 1 } }, quote)).toBe(false);
    expect(matchesReviewedQuote(undefined, quote)).toBe(false);
    // Someone who reviewed a design of the collection at the general price sees the new one before sending.
    const collection = buildRequestQuote("vitral", "vidriera", []);
    expect(matchesReviewedQuote({ ...collection, base: { ...collection.base, price: 59900 }, total: 59900 }, collection)).toBe(false);
  });
  it("rejects duplicate addons and incompatible variants", () => {
    expect(() => buildRequestQuote("vino-editorial", "vino-tipografico", ["music", "music"])).toThrow();
    expect(() => buildRequestQuote("vino-editorial", "atardecer", [])).toThrow();
  });
});
