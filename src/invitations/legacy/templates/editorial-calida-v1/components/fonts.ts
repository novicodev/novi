import { firstNonNullish, type ThemeTokens } from "@/invitations/legacy/templates/themeVars";

/**
 * Typography-trio font loading helpers (design D2 / spec: invitation-template
 * "Typography Trio Font Loading").
 *
 * Leaf module: pure functions only, zero component/DOM imports — the FontLinks
 * RSC consumes it. Families already loaded via next/font (NEXT_FONT_FAMILIES)
 * never produce a runtime <link>, avoiding double downloads while honoring
 * "no @import googleapis" (Playfair keeps loading through next/font).
 */

/** Google Fonts CSS2 URL for one OFL family, runtime display=swap (never blocks first paint). */
export function googleFontsCssUrl(family: string): string {
  const encoded = family.trim().replace(/\+/g, "%2B").replace(/ /g, "+");
  return `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
}

/**
 * Families the root layout already loads via next/font/google — runtime links
 * for these would be double downloads. Derived from src/app/layout.tsx.
 */
export const NEXT_FONT_FAMILIES: ReadonlySet<string> = new Set([
  "Playfair Display",
  "Instrument Sans",
  "Instrument Serif",
  "Geist Mono",
]);

export type TrioFonts = {
  serif: string | null;
  sans: string | null;
  script: string | null;
};

/**
 * Resolve the config-driven trio: event theme wins, template defaults fall
 * back, null otherwise. Families in NEXT_FONT_FAMILIES resolve to null so the
 * renderer never emits a runtime link for them.
 */
export function resolveTrioFonts(
  theme: Partial<ThemeTokens> | null | undefined,
  defaults: Partial<ThemeTokens>
): TrioFonts {
  const resolve = (token: keyof ThemeTokens): string | null => {
    const value =
      firstNonNullish([token], theme) ?? firstNonNullish([token], defaults) ?? null;
    return value != null && !NEXT_FONT_FAMILIES.has(value) ? value : null;
  };
  return {
    serif: resolve("fontSerif"),
    sans: resolve("fontSans"),
    script: resolve("fontScript"),
  };
}