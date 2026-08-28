import { describe, expect, it } from "vitest";
import { parseDetailPairs } from "./details";

/**
 * DetailsCards data (spec: shared-primitives — "DetailsCards parses
 * detalle; valor pairs"). Pure parser: each item splits on the FIRST
 * separator; an item without one becomes detail + empty value; empty items
 * are dropped so the component only renders real cards.
 */

describe("parseDetailPairs", () => {
  it("parses 'detalle; valor' pairs into separate detail/value", () => {
    expect(parseDetailPairs(["Código; Formal", "Mesa; 12"])).toEqual([
      { detail: "Código", value: "Formal" },
      { detail: "Mesa", value: "12" },
    ]);
  });

  it("splits on the first separator only (values may contain ';')", () => {
    expect(parseDetailPairs(["Horario; 18:00; entrada"])).toEqual([
      { detail: "Horario", value: "18:00; entrada" },
    ]);
  });

  it("treats an item without a separator as detail with an empty value", () => {
    expect(parseDetailPairs(["Solo título"])).toEqual([{ detail: "Solo título", value: "" }]);
  });

  it("skips empty/whitespace items and trims both sides", () => {
    expect(parseDetailPairs(["  Mesa ; 12 ", "", "   "])).toEqual([
      { detail: "Mesa", value: "12" },
    ]);
  });

  it("returns an empty list for no items", () => {
    expect(parseDetailPairs([])).toEqual([]);
  });
});