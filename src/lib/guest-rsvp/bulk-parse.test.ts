import { describe, expect, it } from "vitest";
import { parseGuestLines } from "./bulk-parse";

describe("guest-rsvp bulk-parse — parseGuestLines", () => {
  it("parses the spec scenario: 3 lines → 3 guests (contact optional, cupos defaults to 1)", () => {
    const textarea = "Ana | +54 11 5555\nJuan\nMaría | ana@x.com";
    const result = parseGuestLines(textarea);
    expect(result.items).toEqual([
      { name: "Ana", phone: "+54 11 5555", cupos: 1 },
      { name: "Juan", cupos: 1 },
      { name: "María", email: "ana@x.com", cupos: 1 },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("parses `nombre | cupos` as the guest's seats (default 1 for name-only lines)", () => {
    const textarea = "Ana\nJuan | 3\nMaría | 999";
    const result = parseGuestLines(textarea);
    expect(result.items).toEqual([
      { name: "Ana", cupos: 1 },
      { name: "Juan", cupos: 3 },
      { name: "María", cupos: 999 },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("reports a per-row error for cupos out of range (0, 1000, -2) without aborting", () => {
    const result = parseGuestLines("Ana | 0\nJuan | 1000\nMaría | -2");
    expect(result.items).toEqual([]);
    expect(result.errors).toHaveLength(3);
    expect(result.errors[0].line).toBe(1);
    expect(result.errors[0].message).toMatch(/cupos/i);
    expect(result.errors[1].line).toBe(2);
    expect(result.errors[2].line).toBe(3);
  });

  it("reports a per-row error for a non-integer cupos (abc)", () => {
    const result = parseGuestLines("Ana | abc\nJuan");
    expect(result.items).toEqual([{ name: "Juan", cupos: 1 }]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].line).toBe(1);
    expect(result.errors[0].message).toMatch(/inválido/i);
  });

  it("disambiguates bare digits as cupos (123 → seats, not a phone)", () => {
    const result = parseGuestLines("Ana | 123");
    expect(result.items).toEqual([{ name: "Ana", cupos: 123 }]);
    expect(result.errors).toEqual([]);
  });

  it("reports a per-row error for an invalid field without aborting the batch", () => {
    const textarea = "Ana | +54 11 5555\nPedro | !!!\nMaría | ana@x.com";
    const result = parseGuestLines(textarea);
    expect(result.items).toEqual([
      { name: "Ana", phone: "+54 11 5555", cupos: 1 },
      { name: "María", email: "ana@x.com", cupos: 1 },
    ]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].line).toBe(2);
    expect(result.errors[0].message).toMatch(/inválido/i);
  });

  it("reports a per-row error for a phone shorter than 3 chars (DB min)", () => {
    const result = parseGuestLines("Ana | +1\nJuan");
    expect(result.items).toEqual([{ name: "Juan", cupos: 1 }]);
    expect(result.errors).toEqual([{ line: 1, message: expect.stringMatching(/inválido/i) }]);
  });

  it("accepts a 3-char phone (aligned with the schema/DB 3..160 bound)", () => {
    const result = parseGuestLines("Ana | +12\nJuan");
    expect(result.items).toEqual([{ name: "Ana", phone: "+12", cupos: 1 }, { name: "Juan", cupos: 1 }]);
    expect(result.errors).toEqual([]);
  });

  it("reports a per-row error when the name is missing", () => {
    const result = parseGuestLines("Ana\n   | +54 11 5555\nMaría");
    expect(result.items).toEqual([{ name: "Ana", cupos: 1 }, { name: "María", cupos: 1 }]);
    expect(result.errors).toEqual([{ line: 2, message: expect.stringMatching(/nombre/i) }]);
  });

  it("reports a per-row error when the name exceeds 120 chars", () => {
    const result = parseGuestLines(`Ana\n${"a".repeat(121)}\nMaría`);
    expect(result.items).toEqual([{ name: "Ana", cupos: 1 }, { name: "María", cupos: 1 }]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].line).toBe(2);
  });

  it("skips blank lines silently", () => {
    const result = parseGuestLines("\nAna\n\n\nMaría | ana@x.com\n");
    expect(result.items).toEqual([{ name: "Ana", cupos: 1 }, { name: "María", email: "ana@x.com", cupos: 1 }]);
    expect(result.errors).toEqual([]);
  });

  it("handles CRLF line endings", () => {
    const result = parseGuestLines("Ana | +54 11 5555\r\nJuan\r\nMaría | ana@x.com");
    expect(result.items).toHaveLength(3);
    expect(result.errors).toEqual([]);
  });

  it("trims names, contacts and cupos", () => {
    const result = parseGuestLines("  Ana María  |  +54 11 5555  \nJuan | 3 ");
    expect(result.items).toEqual([
      { name: "Ana María", phone: "+54 11 5555", cupos: 1 },
      { name: "Juan", cupos: 3 },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("returns empty result for empty or whitespace-only input", () => {
    expect(parseGuestLines("")).toEqual({ items: [], errors: [] });
    expect(parseGuestLines("   \n  ")).toEqual({ items: [], errors: [] });
  });

  it("prefers `;` as the separator: name; cupos, name; phone, name; email", () => {
    const result = parseGuestLines("Ana; 3\nCarlos\nPérez; +54 11 5555\nMaría; ana@x.com");
    expect(result.items).toEqual([
      { name: "Ana", cupos: 3 },
      { name: "Carlos", cupos: 1 },
      { name: "Pérez", phone: "+54 11 5555", cupos: 1 },
      { name: "María", email: "ana@x.com", cupos: 1 },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("keeps `|` working as a compatibility separator", () => {
    const result = parseGuestLines("Pedro | 2\nLuis | ana@x.com");
    expect(result.items).toEqual([
      { name: "Pedro", cupos: 2 },
      { name: "Luis", email: "ana@x.com", cupos: 1 },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("accepts a tab as a spreadsheet-paste separator", () => {
    const result = parseGuestLines("Ana\t3\nJuan\tana@x.com");
    expect(result.items).toEqual([
      { name: "Ana", cupos: 3 },
      { name: "Juan", email: "ana@x.com", cupos: 1 },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("does NOT split on a comma followed by non-integer text (name keeps the comma)", () => {
    const result = parseGuestLines("Rodríguez, María\nPérez, Juan; 2");
    expect(result.items).toEqual([
      { name: "Rodríguez, María", cupos: 1 },
      { name: "Pérez, Juan", cupos: 2 },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("splits on a comma ONLY when the text after it is a pure integer (cupos)", () => {
    const result = parseGuestLines("Pérez, 3\nAna, 12");
    expect(result.items).toEqual([
      { name: "Pérez", cupos: 3 },
      { name: "Ana", cupos: 12 },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("reports a per-line error when a comma-intent cupos is out of range (Ana, 0 / Ana, 1000)", () => {
    // `, N` with pure digits means cupos even when out of range — the split
    // happens and the range validation produces the cupos error (a name
    // ending in ", 0" is not a plausible person's name).
    const result = parseGuestLines("Ana, 0\nJuan, 1000");
    expect(result.items).toEqual([]);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0].line).toBe(1);
    expect(result.errors[0].message).toMatch(/cupos/i);
    expect(result.errors[1].line).toBe(2);
    expect(result.errors[1].message).toMatch(/cupos/i);
  });

  it("reports a per-row error for an invalid `;` field without aborting the batch", () => {
    const result = parseGuestLines("Juan; abc\nAna");
    expect(result.items).toEqual([{ name: "Ana", cupos: 1 }]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].line).toBe(1);
    expect(result.errors[0].message).toMatch(/inválido/i);
  });

  it("parses an optional third segment as the treatment (a|d|fam|grupo)", () => {
    const result = parseGuestLines(
      "Ana; 2; a\nJuan; 1; d\nFlia X; 2; fam\nCarlos y Ana; 2; grupo\nSolo Nombre"
    );
    expect(result.items).toEqual([
      { name: "Ana", cupos: 2, treatment: "a" },
      { name: "Juan", cupos: 1, treatment: "d" },
      { name: "Flia X", cupos: 2, treatment: "fam" },
      { name: "Carlos y Ana", cupos: 2, treatment: "grupo" },
      { name: "Solo Nombre", cupos: 1 },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("accepts treatment case-insensitively and stores it lowercase", () => {
    const result = parseGuestLines("Ana; 2; A\nJuan; 1; FAM");
    expect(result.items).toEqual([
      { name: "Ana", cupos: 2, treatment: "a" },
      { name: "Juan", cupos: 1, treatment: "fam" },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("parses the treatment after a `|` second separator too", () => {
    const result = parseGuestLines("Pedro | 2 | d\nLuis | 3 | grupo");
    expect(result.items).toEqual([
      { name: "Pedro", cupos: 2, treatment: "d" },
      { name: "Luis", cupos: 3, treatment: "grupo" },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("keeps `nombre` and `nombre | cupos` working without a treatment", () => {
    const result = parseGuestLines("Ana\nJuan; 3");
    expect(result.items).toEqual([
      { name: "Ana", cupos: 1 },
      { name: "Juan", cupos: 3 },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("reports a per-row error for an invalid treatment (x)", () => {
    const result = parseGuestLines("Ana; 1; x\nJuan; 2; a");
    expect(result.items).toEqual([{ name: "Juan", cupos: 2, treatment: "a" }]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].line).toBe(1);
    expect(result.errors[0].message).toMatch(/tratamiento/i);
  });

  it("allows an empty treatment segment (trailing separator) as absent", () => {
    const result = parseGuestLines("Ana; 2;\nJuan");
    expect(result.items).toEqual([
      { name: "Ana", cupos: 2 },
      { name: "Juan", cupos: 1 },
    ]);
    expect(result.errors).toEqual([]);
  });
});