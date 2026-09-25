import { describe, expect, it } from "vitest";
import { resolveDesignPlan, type AuthorizedRuntimeAsset } from "./resolveDesignPlan";

const asset = {
  assetId: "550e8400-e29b-41d4-a716-446655440000",
  assetIntent: "hero" as const,
  displayOrder: null,
  approvedAlt: "Retrato de Ana",
  purpose: "invitation" as const,
  usageConsentAt: "2026-09-18T12:00:00.000Z",
};

function resolve(overrides: Record<string, unknown> & { assets?: AuthorizedRuntimeAsset[] } = {}) {
  const { assets = [asset], ...briefOverrides } = overrides;
  return resolveDesignPlan({
    brief: {
      definitionId: "brief-v2",
      definitionVersion: 2,
      revision: 4,
      title: "XV de Ana",
      summary: "Una noche especial",
      content: { visualPreferences: ["floral"], palette: ["tierra"], typography: "serif" },
      ...briefOverrides,
    },
    capabilities: ["music", "countdown", "music"],
    assets,
  });
}

describe("resolveDesignPlan", () => {
  it("derives a deterministic, cataloged v2 plan without forwarding free text", () => {
    const result = resolve();
    expect(result).toMatchObject({
      ok: true,
      data: {
        key: "garden-ceremony",
        layoutKey: "garden-editorial",
        variants: { hero: "full-bleed", details: "timeline", rsvp: "cta" },
        themeTokens: { colorPalette: "sage-rose", typography: "serif-sans" },
        capabilities: ["countdown", "music"],
        assets: [{ assetId: asset.assetId, role: "hero", alt: asset.approvedAlt }],
        provenance: { source: "approved-runtime-brief", sourceRevision: 5, briefDefinitionId: "brief-v2", briefDefinitionVersion: 2 },
      },
    });
    expect(JSON.stringify(result)).not.toContain("Una noche especial");
  });

  it("uses the stable v1 fallback and accepts no assets", () => {
    const result = resolveDesignPlan({
      brief: { definitionId: "brief-v1", definitionVersion: 1, revision: 0, title: "Boda", summary: "Celebración", content: {} },
      capabilities: [],
      assets: [],
    });
    expect(result).toMatchObject({ ok: true, data: { key: "celebration-portrait", layoutKey: "portrait-ceremony", assets: [] } });
  });

  it("maps v3 sensations through its own registered definition", () => {
    const result = resolveDesignPlan({
      brief: {
        definitionId: "brief-v3", definitionVersion: 3, revision: 2, title: "XV", summary: "Jardín íntimo",
        content: { world: "jardin_encantado", sensations: ["intima", "delicada"] },
      },
      capabilities: ["rsvp-whatsapp"],
      assets: [asset],
    });
    expect(result).toMatchObject({ ok: true, data: { key: "garden-ceremony", designPreferences: { mood: "romantic" } } });
  });

  it("fails closed for unsupported briefs, capabilities, and unauthorized assets", () => {
    expect(resolve({ definitionVersion: 99 })).toMatchObject({ ok: false, code: "UNSUPPORTED_BRIEF" });
    expect(resolveDesignPlan({
      brief: { definitionId: "brief-v1", definitionVersion: 1, revision: 0, title: "Boda", summary: "Celebración", content: {} },
      capabilities: ["arbitrary-css"], assets: [],
    })).toMatchObject({ ok: false, code: "INVALID_CAPABILITIES" });
    expect(resolveDesignPlan({
      brief: { definitionId: "brief-v1", definitionVersion: 1, revision: 0, title: "Boda", summary: "Celebración", content: {} },
      capabilities: [], assets: [{ ...asset, purpose: "reference" }],
    })).toMatchObject({ ok: false, code: "INVALID_ASSETS" });
    expect(resolveDesignPlan({
      brief: { definitionId: "brief-v1", definitionVersion: 1, revision: 0, title: "Boda", summary: "Celebración", content: {} },
      capabilities: [], assets: [{ ...asset, assetIntent: null }],
    })).toMatchObject({ ok: false, code: "INVALID_ASSETS" });
  });

  it("uses semantic roles and explicit gallery order, not upload order or filenames", () => {
    const gallery = {
      ...asset,
      assetId: "660e8400-e29b-41d4-a716-446655440000",
      assetIntent: "gallery" as const,
      displayOrder: 0,
      approvedAlt: "Flores del jardín",
    };
    const result = resolve({ assets: [gallery, asset] });
    expect(result).toMatchObject({
      ok: true,
      data: {
        assets: [
          { assetId: asset.assetId, role: "hero", alt: "Retrato de Ana" },
          { assetId: gallery.assetId, role: "gallery", alt: "Flores del jardín" },
        ],
      },
    });
  });
});
