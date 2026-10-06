import { describe, expect, it } from "vitest";
import { getSharedRuntimeLayout, SHARED_RUNTIME_LAYOUT_CATALOG } from "../layouts/catalog";
import { HERO_CONTRACT_CATALOG, HERO_DECORATION_ZONES, HERO_HEIGHTS, HERO_OVERLAYS, HERO_ZONES, HeroContractSchema, resolveHeroContract } from "./catalog";
import { contrastRatio, resolveSharedRuntimeTheme } from "../theme";

function composite(background: string, media: "#000000" | "#ffffff", alpha: number): string {
  const channel = (hex: string, index: number) => parseInt(hex.slice(index, index + 2), 16);
  return `#${[1, 3, 5].map((index) =>
    Math.round(channel(background, index) * alpha + channel(media, index) * (1 - alpha))
      .toString(16).padStart(2, "0"),
  ).join("")}`;
}

describe("release-owned hero safe areas", () => {
  it("has exact vocabularies and a tuple for every permitted layout/focal pair", () => {
    expect(HERO_ZONES).toEqual(["top", "center", "bottom", "start", "end"]);
    expect(HERO_OVERLAYS).toEqual(["scrim-bottom", "scrim-start", "soft-panel", "solid-panel"]);
    expect(HERO_HEIGHTS).toEqual(["compact", "viewport", "extended"]);
    expect(HERO_DECORATION_ZONES).toEqual(["corners", "top-edge", "bottom-edge"]);
    const expected = SHARED_RUNTIME_LAYOUT_CATALOG.flatMap((layout) =>
      layout.visualPreset.allowedHeroFocalPoints.map((focal) => `${layout.layoutKey}/${focal}`),
    );
    expect(HERO_CONTRACT_CATALOG.map((item) => `${item.layoutKey}/${item.mediaFocalPoint}`).sort()).toEqual(expected.sort());
    for (const tuple of HERO_CONTRACT_CATALOG) {
      expect(HeroContractSchema.parse(tuple)).toEqual(tuple);
      expect(getSharedRuntimeLayout(tuple.layoutKey).visualPreset.allowedHeroFocalPoints).toContain(tuple.mediaFocalPoint);
      expect(tuple.decorationZones).not.toContain(tuple.textZone);
    }
  });

  it("rejects invented values, free coordinates and uncataloged combinations", () => {
    const valid = HERO_CONTRACT_CATALOG[0];
    expect(HeroContractSchema.safeParse({ ...valid, textZone: "42%" }).success).toBe(false);
    expect(HeroContractSchema.safeParse({ ...valid, overlay: "custom-gradient" }).success).toBe(false);
    expect(HeroContractSchema.safeParse({ ...valid, height: "65vh" }).success).toBe(false);
    expect(HeroContractSchema.safeParse({ ...valid, decorationZones: ["floating"] }).success).toBe(false);
    expect(HeroContractSchema.safeParse({ ...valid, x: 42 }).success).toBe(false);
    expect(HeroContractSchema.safeParse({ ...valid, overlay: "scrim-start" }).success).toBe(false);
    expect(() => resolveHeroContract({ layoutKey: "garden-editorial", mediaFocalPoint: "left" })).toThrow();
    expect(() => resolveHeroContract({ layoutKey: "night-editorial", mediaFocalPoint: "left", hasCornerDecoration: true })).toThrow();
  });

  it("keeps text contrast above 4.5:1 at the weakest 98% panel edge", () => {
    for (const colorPalette of ["ivory-gold", "sage-rose", "midnight-lilac"] as const) {
      const tokens = resolveSharedRuntimeTheme({ layoutKey: "portrait-ceremony", colorPalette }).tokens;
      for (const media of ["#000000", "#ffffff"] as const) {
        expect(contrastRatio(tokens["--inv-text"], composite(tokens["--inv-bg"], media, 0.98))).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
