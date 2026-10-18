export const defaultTheme = {
  primaryColor: "#111827",
  secondaryColor: "#6b7280",
  // Declared dangling literal (kept-as-is per ADR-0002 boundary): --font-geist-sans
  // no longer exists; the invalid declaration inherits the repaired base font.
  fontFamily: "var(--font-geist-sans)",
  // Typography trio defaults (design D3 — basic shares the bella-bestia script)
  fontSerif: "Playfair Display",
  fontSans: "DM Sans",
  fontScript: "Great Vibes",
} as const;

export type ThemeConfig = {
  primaryColor: string | null;
  secondaryColor: string | null;
  fontFamily: string | null;
  fontSerif: string | null;
  fontSans: string | null;
  fontScript: string | null;
};
