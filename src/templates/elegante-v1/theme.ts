export const defaultTheme = {
  primaryColor: "#4A3F35",
  secondaryColor: "#B08D57",
  fontFamily: "Georgia, 'Times New Roman', serif",
  // Typography trio defaults (design D3 — elegant bella-bestia script)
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