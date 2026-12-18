import { describe, expect, it } from "vitest";
import { isSimpleProductionEnabled, usesSimpleProduction } from "./flag";

describe("simplified production flag", () => {
  it("is off unless explicitly enabled", () => {
    expect(isSimpleProductionEnabled({})).toBe(false);
    expect(isSimpleProductionEnabled({ NOVI_SIMPLE_PRODUCTION: "0" })).toBe(false);
    expect(isSimpleProductionEnabled({ NOVI_SIMPLE_PRODUCTION: "yes" })).toBe(false);
    expect(isSimpleProductionEnabled({ NOVI_SIMPLE_PRODUCTION: "1" })).toBe(true);
    expect(isSimpleProductionEnabled({ NOVI_SIMPLE_PRODUCTION: " TRUE " })).toBe(true);
  });

  it("applies only to the pilot design", () => {
    const on = { NOVI_SIMPLE_PRODUCTION: "1" };
    expect(usesSimpleProduction("rosa-ceremonial", on)).toBe(true);
    expect(usesSimpleProduction("luz-de-gracia", on)).toBe(false);
    expect(usesSimpleProduction(null, on)).toBe(false);
    expect(usesSimpleProduction("rosa-ceremonial", {})).toBe(false);
  });
});
