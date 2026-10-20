import { describe, expect, it } from "vitest";
import { isProductionSchemaMissing } from "./productionSchema";

describe("production schema availability", () => {
  it.each(["42703", "PGRST202", "PGRST204"])("identifies %s without falling back to another release", (code) => {
    expect(isProductionSchemaMissing({ code })).toBe(true);
  });
  it("does not conceal authorization, network or other database errors", () => {
    for (const error of [null, { code: "42501" }, { code: "23514" }, { message: "network unavailable" }]) expect(isProductionSchemaMissing(error)).toBe(false);
  });
});
