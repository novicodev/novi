import { describe, it, expect } from "vitest";
import type { CSSProperties } from "react";
import {
  themeVars,
  EDITORIAL_THEME_VARS,
  type ThemeTokens,
} from "./themeVars";
import { defaultTheme } from "./editorial-calida-v1/theme";

/** Custom properties aren't known keys of CSSProperties — read them back as a record. */
const readVars = (
  vars: CSSProperties
): Record<string, string | undefined> => vars as unknown as Record<string, string | undefined>;

// Full expected output on the defaults path — pins the exact hexes that
// globals.css hardcoded before this change (byte-identical visuals gate).
const EXPECTED_DEFAULTS = {
  "--bg-primary": "#F7F5F0",
  "--bg-surface": "#FFFFFF",
  "--text-main": "#3B2E2B",
  "--text-muted": "#6E5A44",
  "--brand": "#4A5D36",
  "--accent-gold": "#D4AF37",
  "--accent-burgundy": "#6B1D2F",
  "--accent-pink": "#F8E2E2",
  "--invitation-font-family": "var(--font-serif)",
  // Typography trio defaults (design D3 — editorial: Playfair/DM Sans/Parisienne)
  "--invitation-font-serif": "Playfair Display",
  "--invitation-font-sans": "DM Sans",
  "--invitation-font-script": "Parisienne",
};

describe("themeVars mapper", () => {
  it("defaults path: editorial defaultTheme produces the current stylesheet hexes", () => {
    const vars = themeVars(defaultTheme, defaultTheme, EDITORIAL_THEME_VARS);
    expect(vars).toEqual(EXPECTED_DEFAULTS);
  });

  it("null theme falls back to defaults entirely (mapper accepts null)", () => {
    const vars = themeVars(null, defaultTheme, EDITORIAL_THEME_VARS);
    expect(vars).toEqual(EXPECTED_DEFAULTS);
  });

  it("undefined theme falls back to defaults entirely (mapper accepts undefined)", () => {
    const vars = themeVars(undefined, defaultTheme, EDITORIAL_THEME_VARS);
    expect(vars).toEqual(EXPECTED_DEFAULTS);
  });

  it("null token resolves to defaultTheme per token (#F7F5F0 for bgPrimary)", () => {
    const theme = { bgPrimary: null } as ThemeTokens;
    const vars = readVars(themeVars(theme, defaultTheme, EDITORIAL_THEME_VARS));
    expect(vars["--bg-primary"]).toBe("#F7F5F0");
    // untouched tokens still resolve from defaults
    expect(vars["--text-main"]).toBe("#3B2E2B");
  });

  it("absent token resolves to defaultTheme per token", () => {
    const theme = {} as ThemeTokens;
    const vars = themeVars(theme, defaultTheme, EDITORIAL_THEME_VARS);
    expect(vars).toEqual(EXPECTED_DEFAULTS);
  });

  it("chain --brand: specific brandPrimary wins over legacy primaryColor", () => {
    const theme = {
      brandPrimary: "#ABCDEF",
      primaryColor: "#000000",
    } as ThemeTokens;
    const vars = readVars(themeVars(theme, {}, EDITORIAL_THEME_VARS));
    expect(vars["--brand"]).toBe("#ABCDEF");
  });

  it("chain --brand: legacy primaryColor used when brandPrimary is null", () => {
    const theme = { brandPrimary: null, primaryColor: "#123456" } as ThemeTokens;
    const vars = readVars(themeVars(theme, {}, EDITORIAL_THEME_VARS));
    expect(vars["--brand"]).toBe("#123456");
  });

  it("chain --accent-gold: legacy secondaryColor used when accentGold absent", () => {
    const theme = { secondaryColor: "#654321" } as ThemeTokens;
    const vars = readVars(themeVars(theme, {}, EDITORIAL_THEME_VARS));
    expect(vars["--accent-gold"]).toBe("#654321");
  });

  describe("purity", () => {
    it("two calls with same input deep-equal", () => {
      const theme: ThemeTokens = { ...defaultTheme };
      const a = themeVars(theme, defaultTheme, EDITORIAL_THEME_VARS);
      const b = themeVars(theme, defaultTheme, EDITORIAL_THEME_VARS);
      expect(a).toEqual(b);
      expect(a).not.toBe(b); // fresh object each call
    });

    it("does not mutate its input", () => {
      const theme: ThemeTokens = structuredClone({ ...defaultTheme });
      const snapshot = structuredClone(theme);
      themeVars(theme, defaultTheme, EDITORIAL_THEME_VARS);
      expect(theme).toEqual(snapshot);
    });
  });

  describe("font-cycle guard (design D1)", () => {
    it("fontFamily 'var(--font-serif)' emits --invitation-font-family, never --font-serif", () => {
      const theme: ThemeTokens = { fontFamily: "var(--font-serif)" };
      const vars = readVars(themeVars(theme, {}, EDITORIAL_THEME_VARS));
      expect(vars["--invitation-font-family"]).toBe("var(--font-serif)");
      expect(Object.keys(vars)).not.toContain("--font-serif");
      expect(Object.keys(vars)).not.toContain("--font-sans-editorial");
    });

    it("trio slot with event value emits the configured family; null trio falls back to defaults", () => {
      const theme: ThemeTokens = {
        fontSans: "DM Sans",
        fontSerif: null,
        fontScript: null,
      };
      const vars = readVars(themeVars(theme, defaultTheme, EDITORIAL_THEME_VARS));
      expect(vars["--invitation-font-sans"]).toBe("DM Sans");
      // event-null trio tokens fall back to the template defaults
      expect(vars["--invitation-font-serif"]).toBe("Playfair Display");
      expect(vars["--invitation-font-script"]).toBe("Parisienne");
      // the reserved general slot keeps emitting fontFamily independently
      expect(vars["--invitation-font-family"]).toBe("var(--font-serif)");
    });

    it("cycle guard covers all 4 --invitation-font-* slots (never self-reference)", () => {
      const selfReferencing: ThemeTokens = {
        fontFamily: "var(--invitation-font-family)",
        fontSerif: "var(--invitation-font-serif)",
        fontSans: "var(--invitation-font-sans)",
        fontScript: "var(--invitation-font-script)",
      };
      const vars = readVars(themeVars(selfReferencing, {}, EDITORIAL_THEME_VARS));
      const fontSlots = Object.keys(EDITORIAL_THEME_VARS).filter((k) =>
        k.startsWith("--invitation-font-")
      );
      expect(fontSlots).toHaveLength(4);
      for (const slot of fontSlots) {
        expect(Object.keys(vars)).not.toContain(slot);
      }
      expect(vars).toEqual({});
    });

    it("synthetic self-reference: value referencing its own var name is skipped", () => {
      const vars = themeVars(
        { textMain: "var(--text-main)" },
        {},
        { "--text-main": ["textMain"] }
      );
      expect(Object.keys(vars)).not.toContain("--text-main");
      expect(vars).toEqual({});
    });
  });

  describe("all-null ⇒ var absent", () => {
    it("emits nothing (never undefined values) when neither theme nor defaults resolve", () => {
      const empty = {} as Partial<ThemeTokens>;
      const vars = themeVars({}, empty, EDITORIAL_THEME_VARS);
      expect(vars).toEqual({});
      for (const value of Object.values(vars)) {
        expect(value).not.toBeUndefined();
      }
    });

    it("skips only unresolvable entries, keeps resolvable ones", () => {
      const theme: ThemeTokens = { textMain: "#112233" };
      const vars = themeVars(theme, {}, EDITORIAL_THEME_VARS);
      expect(vars).toEqual({ "--text-main": "#112233" });
    });
  });
});
