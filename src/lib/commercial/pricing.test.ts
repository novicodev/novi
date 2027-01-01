import { describe, expect, it } from "vitest";
import { baseInvitation, commercialPriceEvidence, invitationSelectionPrice } from "./pricing";

describe("base invitation plus optional addons", () => {
  it("keeps the confirmed base price when no addons are selected", () => {
    expect(invitationSelectionPrice("rosa-ceremonial", [])).toEqual({ base: 59900, extras: 0, total: 59900, currency: "COP" });
  });

  it("adds only the selected canonical addon prices", () => {
    expect(invitationSelectionPrice("rosa-ceremonial", ["music", "novi-rsvp"])).toEqual({ base: 59900, extras: 39800, total: 99700, currency: "COP" });
    expect(invitationSelectionPrice("rosa-ceremonial", ["music", "photo-gallery", "animated-envelope", "novi-rsvp"]).total).toBe(134500);
    expect(() => invitationSelectionPrice("rosa-ceremonial", ["music", "music"])).toThrow();
  });

  it.each(["hilo-azul", "vitral", "jardin-de-papel", "dalia-coral", "olivo", "noche-encantada", "azahar"])("starts %s, of the collection in motion, at its own price", (design) => {
    expect(invitationSelectionPrice(design, [])).toEqual({ base: 79900, extras: 0, total: 79900, currency: "COP" });
    expect(commercialPriceEvidence(design, ["music"])).toMatchObject({ base: { id: "base-invitation", price: 79900 }, total: 89800 });
  });

  it("uses the general price without a design, with a retired one and with every classic", () => {
    for (const design of [undefined, null, "", "retired", "cuento-de-hadas", "jardin-encantado"]) expect(baseInvitation(design).price).toBe(59900);
  });
});
