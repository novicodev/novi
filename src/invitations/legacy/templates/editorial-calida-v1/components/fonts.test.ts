import { describe, it, expect } from "vitest";
import {
  googleFontsCssUrl,
  NEXT_FONT_FAMILIES,
  resolveTrioFonts,
} from "./fonts";
import { defaultTheme as editorialDefaults } from "@/invitations/legacy/templates/editorial-calida-v1/theme";

/**
 * Typography-trio font loading helpers (spec: invitation-template "Typography
 * Trio Font Loading" / "Trio loads without blocking render"). Pure node-env —
 * no DOM, no components.
 */
describe("googleFontsCssUrl", () => {
  it("encodes spaces as + and appends display=swap (DM Sans)", () => {
    expect(googleFontsCssUrl("DM Sans")).toBe(
      "https://fonts.googleapis.com/css2?family=DM+Sans&display=swap"
    );
  });

  it("encodes a literal + in the family name as %2B", () => {
    expect(googleFontsCssUrl("A+B Sans")).toBe(
      "https://fonts.googleapis.com/css2?family=A%2BB+Sans&display=swap"
    );
  });
});

describe("NEXT_FONT_FAMILIES skip-set", () => {
  it("lists the families already loaded via next/font in the root layout", () => {
    for (const family of ["Playfair Display", "Instrument Sans", "Instrument Serif", "Geist Mono"]) {
      expect(NEXT_FONT_FAMILIES.has(family)).toBe(true);
    }
  });
});

describe("resolveTrioFonts precedence (event > defaults > null)", () => {
  it("event value wins over defaults", () => {
    const trio = resolveTrioFonts(
      { fontSans: "DM Sans" },
      { fontSans: "Open Sans", fontSerif: "Cormorant Garamond", fontScript: "Parisienne" }
    );
    expect(trio.sans).toBe("DM Sans");
    expect(trio.serif).toBe("Cormorant Garamond");
  });

  it("null event token falls back to defaults", () => {
    const trio = resolveTrioFonts(
      { fontSerif: null, fontSans: null, fontScript: null },
      { fontSans: "DM Sans" }
    );
    expect(trio.sans).toBe("DM Sans");
    expect(trio.serif).toBeNull();
    expect(trio.script).toBeNull();
  });

  it("both absent → null for every family", () => {
    const trio = resolveTrioFonts({}, {});
    expect(trio).toEqual({ serif: null, sans: null, script: null });
  });

  it("families in NEXT_FONT_FAMILIES never resolve to a runtime link (Playfair stays next/font)", () => {
    const trio = resolveTrioFonts({ fontSerif: "Playfair Display" }, {});
    expect(trio.serif).toBeNull();
  });

  it("non-skip families are not filtered", () => {
    const trio = resolveTrioFonts({ fontScript: "Parisienne" }, {});
    expect(trio.script).toBe("Parisienne");
  });

  it("editorial defaults resolve to DM Sans + Parisienne links only (Playfair skipped)", () => {
    const trio = resolveTrioFonts(null, editorialDefaults);
    expect(trio.serif).toBeNull(); // Playfair Display is a NEXT_FONT_FAMILIES member
    expect(trio.sans).toBe("DM Sans");
    expect(trio.script).toBe("Parisienne");
  });
});