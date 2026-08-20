export const defaultTheme = {
  primaryColor: "#111827",
  secondaryColor: "#6b7280",
  fontFamily: "var(--font-geist-sans)",
} as const;

export type ThemeConfig = {
  primaryColor: string | null;
  secondaryColor: string | null;
  fontFamily: string | null;
};
