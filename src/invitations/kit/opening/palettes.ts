import type { CSSProperties } from "react";

/** Colour tokens for a paper envelope. Everything else is derived in CSS. */
export type OpeningPalette = {
  bg: string; light: string; vignette: string; ink: string; accent: string; accentLine: string;
  paper: string; paperHi: string; paperLo: string; paperText: string;
  liner: string; linerHi: string; linerLo: string;
  card: string; cardLine: string;
  wax: string; waxHi: string; waxLo: string; waxText: string;
};

export const openingPalettes = {
  "sage-gold": {
    bg: "#e9efd9", light: "#ffffff", vignette: "#c8d4a4", ink: "#3c4631", accent: "#9a7a35", accentLine: "#c7ad6e",
    paper: "#b9c98d", paperHi: "#d6e1ae", paperLo: "#8f9f58", paperText: "#fbfaf2",
    liner: "#cfdca8", linerHi: "#eef3da", linerLo: "#aebb78",
    card: "#fbf9f0", cardLine: "#cfd3b8",
    wax: "#c4a15a", waxHi: "#f0dda5", waxLo: "#97702d", waxText: "#382a13",
  },
  "ivory-rose": {
    bg: "#f6ebe6", light: "#ffffff", vignette: "#e5c6c0", ink: "#5a3f44", accent: "#9b5b68", accentLine: "#d2a3ab",
    paper: "#e8c9c6", paperHi: "#f5e0dc", paperLo: "#c79a9a", paperText: "#fffaf6",
    liner: "#f1dcd6", linerHi: "#fbefea", linerLo: "#dfbcb8",
    card: "#fffaf5", cardLine: "#e6cfc9",
    wax: "#a64c5d", waxHi: "#d98d98", waxLo: "#6e2433", waxText: "#fde8e6",
  },
  "nude-gold": {
    bg: "#c9a68b", light: "#ecd5c0", vignette: "#8a6247", ink: "#2e1f17", accent: "#4f3322", accentLine: "#b8956a",
    paper: "#c79f82", paperHi: "#dcbaa0", paperLo: "#a67a5c", paperText: "#fbf2e6",
    liner: "#5e4231", linerHi: "#7b5a44", linerLo: "#3f2b20",
    card: "#e6cdb7", cardLine: "#c4a285",
    wax: "#c9a35b", waxHi: "#f1dca0", waxLo: "#8c6528", waxText: "#4a3414",
  },
  "midnight-gold": {
    bg: "#c4ced9", light: "#eef2f4", vignette: "#8fa0b4", ink: "#25374a", accent: "#a98333", accentLine: "#cdb26f",
    paper: "#3d5875", paperHi: "#58769a", paperLo: "#25384f", paperText: "#f4f1e6",
    liner: "#2c425b", linerHi: "#4a6684", linerLo: "#1d2f44",
    card: "#f7f4ea", cardLine: "#c5ccd4",
    wax: "#c4a15a", waxHi: "#f0dda5", waxLo: "#97702d", waxText: "#382a13",
  },
} satisfies Record<string, OpeningPalette>;

export type OpeningPaletteName = keyof typeof openingPalettes;

export function paletteVars(p: OpeningPalette): CSSProperties {
  return {
    "--eo-bg": p.bg, "--eo-light": p.light, "--eo-vignette": p.vignette, "--eo-ink": p.ink,
    "--eo-accent": p.accent, "--eo-accent-line": p.accentLine,
    "--eo-paper": p.paper, "--eo-paper-hi": p.paperHi, "--eo-paper-lo": p.paperLo, "--eo-paper-text": p.paperText,
    "--eo-liner": p.liner, "--eo-liner-hi": p.linerHi, "--eo-liner-lo": p.linerLo,
    "--eo-card": p.card, "--eo-card-line": p.cardLine,
    "--eo-wax": p.wax, "--eo-wax-hi": p.waxHi, "--eo-wax-lo": p.waxLo, "--eo-wax-text": p.waxText,
    "--eo-serif": "var(--font-serif), Georgia, serif", "--eo-script": "var(--font-serif), Georgia, serif",
    "--eo-sans": "var(--font-sans), system-ui, sans-serif",
  } as CSSProperties;
}
