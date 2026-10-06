import { describe, expect, it } from "vitest";
import { resolveSharedRuntimeTheme, contrastRatio } from "./theme";
import { isSemanticSurfacesContrastSafe, resolveBeatSurface, resolveSurfaceTokens } from "./semanticSurfaces";
import { SURFACE_ROLES, type ContentProfile } from "./composition/contracts";
import { COMPOSITION_PLAN_CATALOG, resolveCompositionBeats } from "./composition/catalog";

describe("semantic surface contrast", () => {
  it.each(["ivory-gold", "sage-rose", "midnight-lilac"] as const)("validates every pair for %s", (colorPalette) => {
    const theme = resolveSharedRuntimeTheme({ layoutKey: "portrait-ceremony", colorPalette });
    expect(isSemanticSurfacesContrastSafe(theme.surfaces)).toBe(true);
    for (const role of SURFACE_ROLES) expect(theme.surfaces[role].foreground).toMatch(/^#[0-9a-f]{6}$/i);
  });
  it("fixes RSVP foreground when the historical surface/primary pair is unreadable", () => {
    // Previously accepted: all checks ignored surface, so RSVP had ratio 1.
    expect(contrastRatio("#6b3f58", "#6b3f58")).toBe(1);
    expect(() => resolveSharedRuntimeTheme({ layoutKey: "portrait-ceremony", overrides: { surface: "#6b3f58" } })).toThrow(/accessible contrast/);
    for (const colorPalette of ["ivory-gold", "sage-rose", "midnight-lilac"] as const) {
      const theme = resolveSharedRuntimeTheme({ layoutKey: "portrait-ceremony", colorPalette });
      expect(contrastRatio(theme.tokens["--inv-on-action"], theme.tokens["--inv-primary"])).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("fails closed for missing roles and invalid text/action/contrast pairs", () => {
    const surfaces = resolveSharedRuntimeTheme({ layoutKey: "portrait-ceremony" }).surfaces;
    expect(isSemanticSurfacesContrastSafe({ ...surfaces, soft: undefined })).toBe(false);
    for (const role of SURFACE_ROLES) {
      for (const key of ["foreground", "muted", "accent", "border", "focus"] as const) {
        expect(isSemanticSurfacesContrastSafe({ ...surfaces, [role]: { ...surfaces[role], [key]: surfaces[role].background } })).toBe(false);
      }
      for (const state of ["default", "hover", "active"] as const) {
        const invalid = { ...surfaces[role].action[state], foreground: surfaces[role].action[state].background };
        expect(isSemanticSurfacesContrastSafe({ ...surfaces, [role]: { ...surfaces[role], action: { ...surfaces[role].action, [state]: invalid } } })).toBe(false);
      }
    }
    expect(isSemanticSurfacesContrastSafe({ ...surfaces, extra: surfaces.canvas })).toBe(false);
  });
  it("keeps surviving beat surfaces identical when optional content inserts or removes beats", () => {
    const base: ContentProfile = { momentCount: 1, narrativeRoles: [], detailKinds: [], hasHeroMedia: false,
      galleryCount: 0, capabilities: [], hasVenueMap: false, hasFooter: false };
    const full: ContentProfile = { ...base, narrativeRoles: ["opening", "reflection", "transition", "closing"],
      detailKinds: ["note"], galleryCount: 1, capabilities: ["countdown", "rsvp-whatsapp"], hasVenueMap: true, hasFooter: true };
    for (const plan of COMPOSITION_PLAN_CATALOG) {
      const surfaces = resolveSharedRuntimeTheme({ layoutKey: plan.key }).surfaces;
      const empty = resolveCompositionBeats({ plan: { key: plan.key, revision: 1 }, profile: base });
      const filled = resolveCompositionBeats({ plan: { key: plan.key, revision: 1 }, profile: full });
      expect(filled.length).toBeGreaterThan(empty.length);
      for (const beat of empty) {
        const retained = filled.find((candidate) => candidate.id === beat.id)!;
        expect(resolveSurfaceTokens(beat.frame, surfaces)).toEqual(resolveSurfaceTokens(retained.frame, surfaces));
      }
    }
  });
  it("rejects missing action states and invisible action border/focus", () => {
    const surfaces = resolveSharedRuntimeTheme({ layoutKey: "night-editorial" }).surfaces;
    for (const role of SURFACE_ROLES) {
      for (const key of ["border", "focus"] as const) {
        expect(isSemanticSurfacesContrastSafe({ ...surfaces, [role]: { ...surfaces[role], action: { ...surfaces[role].action, [key]: surfaces[role].background } } })).toBe(false);
      }
      expect(isSemanticSurfacesContrastSafe({ ...surfaces, [role]: { ...surfaces[role], action: { default: surfaces[role].action.default } } })).toBe(false);
    }
    expect(() => resolveSurfaceTokens({ surface: "canvas" }, null)).toThrow(/contrast/);
  });
  it("resolves each beat by its role regardless of omitted or inserted neighbors", () => {
    const surfaces = resolveSharedRuntimeTheme({ layoutKey: "garden-editorial" }).surfaces;
    for (const plan of COMPOSITION_PLAN_CATALOG) {
      for (const beat of plan.beats) {
        expect(resolveBeatSurface({ surface: beat.surface }, surfaces)).toEqual(surfaces[beat.surface]);
      }
      const remaining = plan.beats.filter((beat) => !["welcome", "reflection", "response"].includes(beat.id));
      expect(remaining.map((beat) => resolveBeatSurface(beat, surfaces))).toEqual(remaining.map((beat) => surfaces[beat.surface]));
    }
    expect(() => resolveBeatSurface({ surface: "custom" }, surfaces)).toThrow();
  });
});
