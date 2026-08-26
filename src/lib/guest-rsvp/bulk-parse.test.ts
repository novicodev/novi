import { describe, expect, it } from "vitest";
import { parseGuestLines } from "./bulk-parse";

describe("guest-rsvp bulk-parse — parseGuestLines", () => {
  it("parses the spec scenario: 3 lines → 3 guests (contact optional)", () => {
    const textarea = "Ana | +54 11 5555\nJuan\nMaría | ana@x.com";
    const result = parseGuestLines(textarea);
    expect(result.items).toEqual([
      { name: "Ana", phone: "+54 11 5555" },
      { name: "Juan" },
      { name: "María", email: "ana@x.com" },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("reports a per-row error for an invalid contact without aborting the batch", () => {
    const textarea = "Ana | +54 11 5555\nPedro | !!!\nMaría | ana@x.com";
    const result = parseGuestLines(textarea);
    expect(result.items).toEqual([
      { name: "Ana", phone: "+54 11 5555" },
      { name: "María", email: "ana@x.com" },
    ]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].line).toBe(2);
    expect(result.errors[0].message).toMatch(/contacto/i);
  });

  it("reports a per-row error for a phone shorter than 3 chars (DB min)", () => {
    const result = parseGuestLines("Ana | 12\nJuan");
    expect(result.items).toEqual([{ name: "Juan" }]);
    expect(result.errors).toEqual([{ line: 1, message: expect.stringMatching(/contacto/i) }]);
  });

  it("accepts a 3-char phone (aligned with the schema/DB 3..160 bound)", () => {
    const result = parseGuestLines("Ana | 123\nJuan");
    expect(result.items).toEqual([{ name: "Ana", phone: "123" }, { name: "Juan" }]);
    expect(result.errors).toEqual([]);
  });

  it("reports a per-row error when the name is missing", () => {
    const result = parseGuestLines("Ana\n   | +54 11 5555\nMaría");
    expect(result.items).toEqual([{ name: "Ana" }, { name: "María" }]);
    expect(result.errors).toEqual([{ line: 2, message: expect.stringMatching(/nombre/i) }]);
  });

  it("reports a per-row error when the name exceeds 120 chars", () => {
    const result = parseGuestLines(`Ana\n${"a".repeat(121)}\nMaría`);
    expect(result.items).toEqual([{ name: "Ana" }, { name: "María" }]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].line).toBe(2);
  });

  it("skips blank lines silently", () => {
    const result = parseGuestLines("\nAna\n\n\nMaría | ana@x.com\n");
    expect(result.items).toEqual([{ name: "Ana" }, { name: "María", email: "ana@x.com" }]);
    expect(result.errors).toEqual([]);
  });

  it("handles CRLF line endings", () => {
    const result = parseGuestLines("Ana | +54 11 5555\r\nJuan\r\nMaría | ana@x.com");
    expect(result.items).toHaveLength(3);
    expect(result.errors).toEqual([]);
  });

  it("trims names and contacts", () => {
    const result = parseGuestLines("  Ana María  |  +54 11 5555  \nJuan ");
    expect(result.items).toEqual([
      { name: "Ana María", phone: "+54 11 5555" },
      { name: "Juan" },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("returns empty result for empty or whitespace-only input", () => {
    expect(parseGuestLines("")).toEqual({ items: [], errors: [] });
    expect(parseGuestLines("   \n  ")).toEqual({ items: [], errors: [] });
  });
});
