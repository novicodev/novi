export const defaultTheme = {
  primaryColor: "#4A3F35",
  secondaryColor: "#B08D57",
  fontFamily: "Georgia, 'Times New Roman', serif",
} as const;

export type ThemeConfig = {
  primaryColor: string | null;
  secondaryColor: string | null;
  fontFamily: string | null;
};