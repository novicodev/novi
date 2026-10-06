import { z } from "zod";
import { contrastRatio } from "./contrast";
import { SURFACE_ROLES, type SurfaceRole } from "./composition/contracts";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const pair = z.object({ background: hex, foreground: hex }).strict();
const surface = z.object({
  background: hex, foreground: hex, muted: hex, accent: hex, border: hex, focus: hex,
  action: z.object({ default: pair, hover: pair, active: pair, border: hex, focus: hex }).strict(),
}).strict();
export const SemanticSurfacesSchema = z.object({ canvas: surface, soft: surface, contrast: surface, media: surface }).strict();
export type SemanticSurface = z.infer<typeof surface>;
export type SemanticSurfaces = z.infer<typeof SemanticSurfacesSchema>;
type Palette = { background: string; surface: string; text: string; muted: string; primary: string; accent: string };

/** Opaque sRGB release mixes, so validation and CSS use the same actual color. */
function mix(first: string, second: string, weight: number): string {
  return "#" + [1, 3, 5].map((index) => Math.round(
    Number.parseInt(first.slice(index, index + 2), 16) * (1 - weight) +
    Number.parseInt(second.slice(index, index + 2), 16) * weight,
  ).toString(16).padStart(2, "0")).join("");
}
function strongest(background: string, candidates: string[]): string {
  return candidates.reduce((best, color) => contrastRatio(color, background) > contrastRatio(best, background) ? color : best);
}
function readable(preferred: string, background: string, fallback: string): string {
  return contrastRatio(preferred, background) >= 4.5 ? preferred : fallback;
}

/** Release-owned formulas; this is not a project color or frame API. */
export function buildSemanticSurfaces(palette: Palette): SemanticSurfaces {
  const backgrounds: Record<SurfaceRole, string> = {
    canvas: palette.background,
    soft: mix(palette.surface, palette.background, 0.3),
    contrast: palette.primary,
    // Opaque backing only. Text over photographs requires the #216 hero contract.
    media: mix(palette.surface, palette.primary, 0.14),
  };
  return Object.fromEntries(SURFACE_ROLES.map((role) => {
    const background = backgrounds[role];
    const fallback = strongest(background, [palette.text, palette.background]);
    const foreground = readable(palette.text, background, fallback);
    const actionBackground = contrastRatio(palette.primary, background) >= 3
      ? palette.primary : strongest(background, [palette.text, palette.background]);
    const onAction = strongest(actionBackground, [palette.text, palette.background]);
    const state = (weight: number) => {
      const candidate = mix(actionBackground, onAction, weight);
      return { background: contrastRatio(onAction, candidate) >= 4.5 && contrastRatio(candidate, background) >= 3 ? candidate : actionBackground, foreground: onAction };
    };
    return [role, {
      background, foreground,
      muted: readable(palette.muted, background, fallback),
      accent: readable(palette.accent, background, fallback),
      border: foreground, focus: foreground,
      action: { default: state(0), hover: state(0.08), active: state(0.14), border: actionBackground, focus: foreground },
    }];
  })) as SemanticSurfaces;
}

/** Required pairs fail closed, including absent keys, malformed colors and states. */
export function isSemanticSurfacesContrastSafe(value: unknown): value is SemanticSurfaces {
  const parsed = SemanticSurfacesSchema.safeParse(value);
  if (!parsed.success) return false;
  return SURFACE_ROLES.every((role) => {
    const colors = parsed.data[role];
    return [colors.foreground, colors.muted, colors.accent].every((color) => contrastRatio(color, colors.background) >= 4.5) &&
      [colors.border, colors.focus, colors.action.border, colors.action.focus].every((color) => contrastRatio(color, colors.background) >= 3) &&
      [colors.action.default, colors.action.hover, colors.action.active].every((state) =>
        contrastRatio(state.foreground, state.background) >= 4.5 && contrastRatio(state.background, colors.background) >= 3);
  });
}

/** Only the catalog beat role selects a surface, never sibling position or identity. */
export function resolveBeatSurface(beat: { surface: unknown }, surfaces: unknown): SemanticSurface {
  const role = z.enum(SURFACE_ROLES).parse(beat.surface);
  if (!isSemanticSurfacesContrastSafe(surfaces)) throw new Error("Invalid semantic surface contrast pairs");
  return SemanticSurfacesSchema.parse(surfaces)[role];
}

/** Scoped frame tokens for #217; no global alias guessing or DOM alternation. */
export function resolveSurfaceTokens(beat: { surface: unknown }, surfaces: unknown) {
  const colors = resolveBeatSurface(beat, surfaces);
  return {
    "--inv-frame-bg": colors.background,
    "--inv-frame-text": colors.foreground,
    "--inv-frame-muted": colors.muted,
    "--inv-frame-accent": colors.accent,
    "--inv-frame-border": colors.border,
    "--inv-frame-focus": colors.focus,
    "--inv-action": colors.action.default.background,
    "--inv-on-action": colors.action.default.foreground,
    "--inv-action-hover": colors.action.hover.background,
    "--inv-on-action-hover": colors.action.hover.foreground,
    "--inv-action-active": colors.action.active.background,
    "--inv-on-action-active": colors.action.active.foreground,
    "--inv-action-border": colors.action.border,
    "--inv-action-focus": colors.action.focus,
  };
}
