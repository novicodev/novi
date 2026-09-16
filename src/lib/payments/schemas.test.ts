import { describe, expect, it } from "vitest";
import { MAX_COP_AMOUNT, normalizeCopAmount, ProjectIdsSchema } from "./schemas";

describe("normalizeCopAmount", () => {
  it.each([0, 1, MAX_COP_AMOUNT, "0", "125000", String(MAX_COP_AMOUNT)])("accepts %s", (value) => {
    expect(normalizeCopAmount(value)).toBe(Number(value));
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, MAX_COP_AMOUNT + 1, "1.5", "-1", "01", "not-a-number"])("rejects %s", (value) => {
    expect(() => normalizeCopAmount(value)).toThrow();
  });
});

describe("ProjectIdsSchema", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  it("requires distinct valid UUIDs", () => {
    expect(ProjectIdsSchema.safeParse([id]).success).toBe(true);
    expect(ProjectIdsSchema.safeParse([id, id]).success).toBe(false);
    expect(ProjectIdsSchema.safeParse(["not-an-id"]).success).toBe(false);
  });
});
