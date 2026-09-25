import type {
  SharedRuntimeColorPalette,
  SharedRuntimeLayoutKey,
  SharedRuntimeThemeOverrides,
  SharedRuntimeTypographySet,
} from "./types";

export type InvitationTheme = {
  className: string;
  colors: {
    background: string;
    surface: string;
    text: string;
    muted: string;
    primary: string;
    accent: string;
  };
  typography: {
    body: string;
    display: string;
    script: string;
    stylesheetUrl?: string;
  };
};

export const SHARED_RUNTIME_THEME_TOKEN_KEYS = [
  "--inv-bg",
  "--inv-surface",
  "--inv-text",
  "--inv-muted",
  "--inv-primary",
  "--inv-accent",
  "--inv-font-body",
  "--inv-font-display",
  "--inv-font-script",
] as const;

export type SharedRuntimeThemeTokenKey = (typeof SHARED_RUNTIME_THEME_TOKEN_KEYS)[number];

export type SharedRuntimeResolvedTheme = {
  layoutKey: SharedRuntimeLayoutKey;
  colorPalette: SharedRuntimeColorPalette;
  typography: SharedRuntimeTypographySet;
  tokens: Record<SharedRuntimeThemeTokenKey, string>;
};

type PalettePreset = {
  background: string;
  surface: string;
  text: string;
  muted: string;
  primary: string;
  accent: string;
};

type TypographyPreset = {
  body: string;
  display: string;
  script: string;
};

export const SHARED_RUNTIME_PALETTE_PRESETS: Record<SharedRuntimeColorPalette, PalettePreset> = {
  "ivory-gold": {
    background: "#fbf8f1",
    surface: "#fffdfb",
    text: "#2d2730",
    muted: "#5f5960",
    primary: "#6b3f58",
    accent: "#8b5e34",
  },
  "sage-rose": {
    background: "#f5f4ec",
    surface: "#fffdfb",
    text: "#26332e",
    muted: "#58635e",
    primary: "#3f6b55",
    accent: "#8a4d59",
  },
  "midnight-lilac": {
    background: "#171426",
    surface: "#24203a",
    text: "#fbf8ff",
    muted: "#c9c1d8",
    primary: "#c6a8f5",
    accent: "#f3b6d1",
  },
};

export const SHARED_RUNTIME_TYPOGRAPHY_PRESETS: Record<SharedRuntimeTypographySet, TypographyPreset> = {
  "serif-sans": {
    body: "DM Sans, ui-sans-serif, sans-serif",
    display: "Playfair Display, ui-serif, serif",
    script: "ui-serif, serif",
  },
  "serif-script": {
    body: "DM Sans, ui-sans-serif, sans-serif",
    display: "Playfair Display, ui-serif, serif",
    script: "Parisienne, cursive",
  },
};

export const SHARED_RUNTIME_LAYOUT_THEME_DEFAULTS: Record<
  SharedRuntimeLayoutKey,
  { colorPalette: SharedRuntimeColorPalette; typography: SharedRuntimeTypographySet }
> = {
  "portrait-ceremony": { colorPalette: "ivory-gold", typography: "serif-script" },
  "garden-editorial": { colorPalette: "sage-rose", typography: "serif-sans" },
  "night-editorial": { colorPalette: "midnight-lilac", typography: "serif-script" },
  "artwork-celebration": { colorPalette: "ivory-gold", typography: "serif-sans" },
};

const COLOR_KEYS = ["background", "surface", "text", "muted", "primary", "accent"] as const;
type ColorKey = (typeof COLOR_KEYS)[number];

function isHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value);
}

function hexToRgb(value: string): [number, number, number] {
  return [1, 3, 5].map((index) => Number.parseInt(value.slice(index, index + 2), 16) / 255) as [number, number, number];
}

function relativeLuminance(value: string): number {
  return hexToRgb(value)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
}

export function contrastRatio(first: string, second: string): number {
  if (!isHexColor(first) || !isHexColor(second)) return 0;
  const light = Math.max(relativeLuminance(first), relativeLuminance(second));
  const dark = Math.min(relativeLuminance(first), relativeLuminance(second));
  return (light + 0.05) / (dark + 0.05);
}

export function isSharedRuntimeThemeContrastSafe(theme: PalettePreset): boolean {
  return (
    contrastRatio(theme.text, theme.background) >= 4.5 &&
    contrastRatio(theme.muted, theme.background) >= 4.5 &&
    contrastRatio(theme.primary, theme.background) >= 4.5 &&
    contrastRatio(theme.accent, theme.background) >= 3
  );
}

function validatePalette(palette: PalettePreset): void {
  if (COLOR_KEYS.some((key) => !isHexColor(palette[key])) || !isSharedRuntimeThemeContrastSafe(palette)) {
    throw new Error("Shared Runtime theme colors must be six-digit hex values with accessible contrast");
  }
}

export function resolveSharedRuntimeTheme(input: {
  layoutKey: SharedRuntimeLayoutKey;
  colorPalette?: SharedRuntimeColorPalette;
  typography?: SharedRuntimeTypographySet;
  overrides?: SharedRuntimeThemeOverrides;
}): SharedRuntimeResolvedTheme {
  const defaults = SHARED_RUNTIME_LAYOUT_THEME_DEFAULTS[input.layoutKey];
  if (!defaults) throw new Error(`Unknown shared runtime layout: ${input.layoutKey}`);
  const colorPalette = input.colorPalette ?? defaults.colorPalette;
  const typography = input.typography ?? defaults.typography;
  const base = SHARED_RUNTIME_PALETTE_PRESETS[colorPalette];
  const type = SHARED_RUNTIME_TYPOGRAPHY_PRESETS[typography];
  if (!base || !type) throw new Error("Unknown Shared Runtime palette or typography set");
  const colors = { ...base, ...input.overrides };
  validatePalette(colors);
  return {
    layoutKey: input.layoutKey,
    colorPalette,
    typography,
    tokens: {
      "--inv-bg": colors.background,
      "--inv-surface": colors.surface,
      "--inv-text": colors.text,
      "--inv-muted": colors.muted,
      "--inv-primary": colors.primary,
      "--inv-accent": colors.accent,
      "--inv-font-body": type.body,
      "--inv-font-display": type.display,
      "--inv-font-script": type.script,
    },
  };
}

export function isSharedRuntimeThemeOverrideKey(value: string): value is ColorKey {
  return COLOR_KEYS.includes(value as ColorKey);
}
