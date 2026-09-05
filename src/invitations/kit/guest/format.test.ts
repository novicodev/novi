import { describe, expect, it } from "vitest";
import { formatGuestAddressee } from "./format";

describe("formatGuestAddressee", () => {
  it("turns persisted treatment keys into invitation copy", () => {
    expect(formatGuestAddressee({ name: "Pérez", treatment: "fam" })).toBe(
      "Querida familia Pérez",
    );
  });

  it("preserves a name when no treatment is available", () => {
    expect(formatGuestAddressee({ name: "Ana", treatment: null })).toBe("Ana");
  });
});
