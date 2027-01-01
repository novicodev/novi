import { describe, expect, it } from "vitest";
import { isSimpleProductionEnabled, usesSimpleProduction } from "./flag";

describe("simplified production flag", () => {
  it("is on by default and off only when explicitly disabled", () => {
    expect(isSimpleProductionEnabled({})).toBe(true);
    expect(isSimpleProductionEnabled({ NOVI_SIMPLE_PRODUCTION: "" })).toBe(true);
    expect(isSimpleProductionEnabled({ NOVI_SIMPLE_PRODUCTION: "1" })).toBe(true);
    expect(isSimpleProductionEnabled({ NOVI_SIMPLE_PRODUCTION: "0" })).toBe(false);
    expect(isSimpleProductionEnabled({ NOVI_SIMPLE_PRODUCTION: " FALSE " })).toBe(false);
    expect(isSimpleProductionEnabled({ NOVI_SIMPLE_PRODUCTION: "off" })).toBe(false);
    expect(isSimpleProductionEnabled({ NOVI_SIMPLE_PRODUCTION: " No " })).toBe(false);
  });

  it("applies only to the designs that opted in", () => {
    const on = { NOVI_SIMPLE_PRODUCTION: "1" };
    expect(usesSimpleProduction("rosa-ceremonial", on)).toBe(true);
    expect(usesSimpleProduction("cuento-de-hadas", on)).toBe(true);
    for (const design of ["hilo-azul", "vitral", "jardin-de-papel", "dalia-coral", "olivo", "noche-encantada", "azahar"]) expect(usesSimpleProduction(design, on)).toBe(true);
    expect(usesSimpleProduction("luz-de-gracia", on)).toBe(false);
    expect(usesSimpleProduction(null, on)).toBe(false);
    expect(usesSimpleProduction("rosa-ceremonial", { NOVI_SIMPLE_PRODUCTION: "0" })).toBe(false);
    expect(usesSimpleProduction("rosa-ceremonial", {})).toBe(true);
  });
});
