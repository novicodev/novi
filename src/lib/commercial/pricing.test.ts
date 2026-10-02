import { describe, expect, it } from "vitest";
import { invitationSelectionPrice } from "./pricing";

describe("base invitation plus optional addons", () => {
  it("keeps the confirmed base price when no addons are selected", () => {
    expect(invitationSelectionPrice([])).toEqual({ base: 59900, extras: 0, total: 59900, currency: "COP" });
  });

  it("adds only the selected canonical addon prices", () => {
    expect(invitationSelectionPrice(["music", "novi-rsvp"])).toEqual({ base: 59900, extras: 39800, total: 99700, currency: "COP" });
    expect(invitationSelectionPrice(["music", "photo-gallery", "animated-envelope", "novi-rsvp"]).total).toBe(134500);
    expect(() => invitationSelectionPrice(["music", "music"])).toThrow();
  });
});
