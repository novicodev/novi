import { describe, expect, it } from "vitest";
import { resolveDesignConfig } from "./resolveDesignConfig";

describe("resolveDesignConfig", () => {
  it("maps a registered brief to a closed DesignConfig without forwarding prose", () => {
    const result = resolveDesignConfig({
      brief: {
        definitionId: "brief-v3",
        definitionVersion: 3,
        revision: 2,
        title: "XV de Ana",
        summary: "Texto privado que no debe publicarse",
        content: {
          world: "jardin_encantado",
          sensations: ["intima", "delicada"],
        },
      },
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        config: {
          plan: { key: "garden-ceremony", revision: 1 },
          composition: {
            layoutKey: "garden-editorial",
            variants: { hero: "full-bleed", details: "timeline", rsvp: "cta" },
          },
          theme: { colorPalette: "sage-rose", typography: "serif-sans" },
          decorations: [
            { assetKey: "watercolor-wash-v1", placement: "background-texture" },
            { assetKey: "gardenia-corners-v1", placement: "hero-corners" },
            { assetKey: "champagne-arc-divider-v1", placement: "section-divider" },
            { assetKey: "champagne-star-ornament-v1", placement: "section-ornament" },
          ],
        },
      },
    });
    expect(JSON.stringify(result)).not.toContain("Texto privado");
  });

  it("keeps the stable registered mappings for legacy brief definitions", () => {
    expect(resolveDesignConfig({
      brief: {
        definitionId: "brief-v1",
        definitionVersion: 1,
        revision: 0,
        title: "Boda",
        summary: "Celebración",
        content: {},
      },
    })).toMatchObject({
      ok: true,
      data: { config: { plan: { key: "celebration-portrait" } } },
    });
  });

  it("fails closed for an unknown or invalid brief definition", () => {
    expect(resolveDesignConfig({
      brief: {
        definitionId: "brief-v3",
        definitionVersion: 99,
        revision: 0,
        title: "XV",
        summary: null,
        content: {},
      },
    })).toMatchObject({ ok: false, code: "UNSUPPORTED_BRIEF" });
  });
});
