import { describe, expect, it } from "vitest";
import { parseGuestLinesWithCupos } from "../supabase/functions/guest-admin/parse.ts";
import { generateToken, isTokenShape } from "../supabase/functions/guest-admin/token.ts";

/**
 * Unit tests for the PURE modules copied into the `guest-admin` Edge Function
 * (supabase/functions/guest-admin/{parse,token}.ts). These are Deno-free:
 * they mirror the src/lib/guest-rsvp bulk-parse/token logic self-contained so
 * the Edge Runtime never imports app code. The Deno entry (index.ts) is not
 * testable under vitest — it is verified via `supabase functions serve` and
 * the Astro-side e2e later.
 */
describe("guest-admin edge parse — parseGuestLinesWithCupos", () => {
  it("parses name-only, cupos, email and phone lines (cupos defaults to 1)", () => {
    const result = parseGuestLinesWithCupos("Ana\nJuan | 3\nMaría | ana@x.com\nPedro | +54 11 5555");
    expect(result.items).toEqual([
      { name: "Ana", cupos: 1 },
      { name: "Juan", cupos: 3 },
      { name: "María", email: "ana@x.com", cupos: 1 },
      { name: "Pedro", phone: "+54 11 5555", cupos: 1 },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("reports per-line errors for invalid cupos (abc, 0, -2, 1000) without aborting", () => {
    const result = parseGuestLinesWithCupos("Ana | abc\nJuan | 0\nMaría | -2\nLuis | 1000\nPaz | 2");
    expect(result.items).toEqual([{ name: "Paz", cupos: 2 }]);
    expect(result.errors).toHaveLength(4);
    for (const [i, line] of [1, 2, 3, 4].entries()) {
      expect(result.errors[i].line).toBe(line);
      expect(result.errors[i].message).toMatch(/inválido/i);
    }
  });

  it("disambiguates bare digits as cupos (123 → seats, not a phone)", () => {
    const result = parseGuestLinesWithCupos("Ana | 123");
    expect(result.items).toEqual([{ name: "Ana", cupos: 123 }]);
    expect(result.errors).toEqual([]);
  });

  it("rejects a missing name and a name over 120 chars per-row", () => {
    const result = parseGuestLinesWithCupos(`Ana\n   | +54\n${"a".repeat(121)}`);
    expect(result.items).toEqual([{ name: "Ana", cupos: 1 }]);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0].message).toMatch(/nombre/i);
    expect(result.errors[1].message).toMatch(/nombre/i);
  });

  it("skips blank lines and trims fields", () => {
    const result = parseGuestLinesWithCupos("\n  Ana María  |  3 \n\n");
    expect(result.items).toEqual([{ name: "Ana María", cupos: 3 }]);
    expect(result.errors).toEqual([]);
  });

  it("handles CRLF line endings and empty input", () => {
    expect(parseGuestLinesWithCupos("Ana\r\nJuan | 2").items).toHaveLength(2);
    expect(parseGuestLinesWithCupos("")).toEqual({ items: [], errors: [] });
  });

  it("prefers `;` as the separator; keeps `|` and tab; comma splits only for integer cupos", () => {
    const result = parseGuestLinesWithCupos(
      "Ana; 3\nPedro | 2\nLuis\t4\nPérez, 5\nRodríguez, María\nAna, 0"
    );
    expect(result.items).toEqual([
      { name: "Ana", cupos: 3 },
      { name: "Pedro", cupos: 2 },
      { name: "Luis", cupos: 4 },
      { name: "Pérez", cupos: 5 },
      // comma NOT a separator here — the comma stays part of the name
      { name: "Rodríguez, María", cupos: 1 },
    ]);
    expect(result.errors).toEqual([
      { line: 6, message: expect.stringMatching(/cupos/i) },
    ]);
  });

  it("semicolon separators still accept email/phone fields", () => {
    const result = parseGuestLinesWithCupos("María; ana@x.com\nJuan; +54 11 5555");
    expect(result.items).toEqual([
      { name: "María", email: "ana@x.com", cupos: 1 },
      { name: "Juan", phone: "+54 11 5555", cupos: 1 },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("parses an optional third segment as the treatment (a|d|fam|grupo, case-insensitive)", () => {
    const result = parseGuestLinesWithCupos(
      "Ana; 2; a\nFlia X; 2; FAM\nCarlos y Ana; 2; grupo\nJuan\nPedro | 3 | d"
    );
    expect(result.items).toEqual([
      { name: "Ana", cupos: 2, treatment: "a" },
      { name: "Flia X", cupos: 2, treatment: "fam" },
      { name: "Carlos y Ana", cupos: 2, treatment: "grupo" },
      { name: "Juan", cupos: 1 },
      { name: "Pedro", cupos: 3, treatment: "d" },
    ]);
    expect(result.errors).toEqual([]);
  });

  it("reports a per-row error for an invalid treatment (x)", () => {
    const result = parseGuestLinesWithCupos("Ana; 1; x\nJuan; 2; a");
    expect(result.items).toEqual([{ name: "Juan", cupos: 2, treatment: "a" }]);
    expect(result.errors).toEqual([
      { line: 1, message: expect.stringMatching(/tratamiento/i) },
    ]);
  });
});

describe("guest-admin edge token — generateToken / isTokenShape", () => {
  it("generates 24-char url-safe tokens and avoids collisions", () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(b).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(a).not.toBe(b);
  });

  it("isTokenShape matches the DB CHECK bounds", () => {
    expect(isTokenShape(generateToken())).toBe(true);
    expect(isTokenShape("short")).toBe(false);
    expect(isTokenShape(`${"a".repeat(23)}!`)).toBe(false);
    expect(isTokenShape(null)).toBe(false);
  });
});