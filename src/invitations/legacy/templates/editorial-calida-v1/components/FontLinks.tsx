import { googleFontsCssUrl, resolveTrioFonts } from "@/invitations/legacy/templates/editorial-calida-v1/components/fonts";
import type { ThemeTokens } from "@/invitations/legacy/templates/themeVars";

/**
 * Runtime Google Fonts loader for the typography trio (design D2).
 *
 * RSC (no "use client"): renders preconnects + deduped stylesheet <link>s with
 * display=swap — first paint never blocks. React 19 hoists these <link>s into
 * <head>. Families in NEXT_FONT_FAMILIES (Playfair, Instrument Sans/Serif,
 * Geist Mono) are already loaded via next/font and never produce a runtime
 * link. Renders null when nothing needs loading.
 *
 * Only the editorial template consumes this (its sections consume the
 * --invitation-font-* slots); basic/elegante have no font table.
 */
export function FontLinks({
  theme,
  defaults,
}: {
  theme: Partial<ThemeTokens> | null | undefined;
  defaults: Partial<ThemeTokens>;
}) {
  const trio = resolveTrioFonts(theme, defaults);
  const families = [...new Set([trio.serif, trio.sans, trio.script])].filter(
    (f): f is string => f != null
  );

  if (families.length === 0) return null;

  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      {families.map((family) => (
        <link key={family} rel="stylesheet" href={googleFontsCssUrl(family)} />
      ))}
    </>
  );
}