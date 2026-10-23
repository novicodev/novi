import { describe, expect, it } from "vitest";
import { resolveComponentVariant, resolveHeroVariant } from "./variants";

const hero = { supported: ["centered-artwork", "split-portrait"], default: "centered-artwork", withPortrait: "split-portrait" } as const;

describe("closed component variants", () => {
  it("resolves only registered variants explicitly supported by a release", () => {
    expect(resolveComponentVariant("countdown", "editorial", ["classic", "editorial"])).toBe("editorial");
    expect(() => resolveComponentVariant("countdown", "editorial", ["classic"])).toThrow(/Unsupported/);
    for (const value of [undefined, "floral", "unknown", { className: "anything" }]) {
      expect(() => resolveComponentVariant("hero", value, hero.supported)).toThrow();
    }
  });
  it("makes the portrait condition explicit and never silently repairs split without a portrait", () => {
    expect(resolveHeroVariant(hero, false)).toBe("centered-artwork");
    expect(resolveHeroVariant(hero, true)).toBe("split-portrait");
    expect(() => resolveHeroVariant({ ...hero, default: "split-portrait" }, false)).toThrow(/portrait/i);
    expect(() => resolveHeroVariant({ ...hero, supported: ["centered-artwork"] }, true)).toThrow(/Unsupported/);
  });
});
