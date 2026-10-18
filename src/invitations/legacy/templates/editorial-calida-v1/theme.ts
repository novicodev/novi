export const defaultTheme = {
  primaryColor: "#4A5D36",
  secondaryColor: "#D4AF37",
  fontFamily: "var(--font-serif)",
  bgPrimary: "#F7F5F0",
  bgSurface: "#FFFFFF",
  textMain: "#3B2E2B",
  textMuted: "#6E5A44",
  brandPrimary: "#4A5D36",
  accentGold: "#D4AF37",
  accentBurgundy: "#6B1D2F",
  accentPink: "#F8E2E2",
  // Typography trio defaults (design D3 — editorial corpus XV)
  fontSerif: "Playfair Display",
  fontSans: "DM Sans",
  fontScript: "Parisienne",
} as const;

export type ThemeConfig = {
  primaryColor: string | null | undefined;
  secondaryColor: string | null | undefined;
  fontFamily: string | null | undefined;
  bgPrimary: string | null | undefined;
  bgSurface: string | null | undefined;
  textMain: string | null | undefined;
  textMuted: string | null | undefined;
  brandPrimary: string | null | undefined;
  accentGold: string | null | undefined;
  accentBurgundy: string | null | undefined;
  accentPink: string | null | undefined;
  fontSerif: string | null | undefined;
  fontSans: string | null | undefined;
  fontScript: string | null | undefined;
};
