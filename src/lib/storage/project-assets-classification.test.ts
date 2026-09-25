import { describe, expect, it } from "vitest";
import { classifyProjectAsset, normalizeProjectAssetIntent } from "./project-assets";

describe("classifyProjectAsset", () => {
  it("keeps references non-authorized", () => {
    expect(classifyProjectAsset({ purpose: "reference", usageConsent: null })).toEqual({
      valid: true,
      purpose: "reference",
      usageConsentAt: null,
    });
  });

  it("rejects invitation files without explicit consent", () => {
    expect(classifyProjectAsset({ purpose: "invitation", usageConsent: null })).toEqual({ valid: false });
  });

  it("records consent for invitation files", () => {
    const result = classifyProjectAsset({ purpose: "invitation", usageConsent: "true" });
    expect(result.valid).toBe(true);
    if (result.valid) expect(result.usageConsentAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("normalizes only an explicit, authorized image intent", () => {
    expect(normalizeProjectAssetIntent({
      purpose: "invitation",
      usageConsentAt: "2026-09-24T12:00:00.000Z",
      mimeType: "image/jpeg",
      assetIntent: "gallery",
      displayOrder: "2",
      approvedAlt: "Retrato de Ana junto a flores blancas",
      approvedCaption: "Ana",
      focalPoint: "top",
      cropMode: "cover",
      audioTitle: null,
      audioArtist: null,
    })).toEqual({
      valid: true,
      data: {
        assetIntent: "gallery",
        displayOrder: 2,
        approvedAlt: "Retrato de Ana junto a flores blancas",
        approvedCaption: "Ana",
        focalPoint: "top",
        cropMode: "cover",
        audioTitle: null,
        audioArtist: null,
      },
    });
  });

  it("does not infer an intent for an unclassified source", () => {
    expect(normalizeProjectAssetIntent({
      purpose: null,
      usageConsentAt: null,
      mimeType: "image/jpeg",
      assetIntent: "",
      displayOrder: null,
      approvedAlt: null,
      approvedCaption: null,
      focalPoint: null,
      cropMode: null,
      audioTitle: null,
      audioArtist: null,
    })).toMatchObject({ valid: true, data: { assetIntent: null } });
  });

  it("rejects a reference, a filename-like alt and incompatible media", () => {
    const base = {
      usageConsentAt: "2026-09-24T12:00:00.000Z",
      assetIntent: "hero",
      displayOrder: null,
      approvedAlt: "photo.jpg",
      approvedCaption: null,
      focalPoint: null,
      cropMode: null,
      audioTitle: null,
      audioArtist: null,
    };
    expect(normalizeProjectAssetIntent({ ...base, purpose: "reference", mimeType: "image/jpeg" })).toEqual({ valid: false });
    expect(normalizeProjectAssetIntent({ ...base, purpose: "invitation", mimeType: "application/pdf" })).toEqual({ valid: false });
  });

  it("requires a bounded order only for gallery and a title for audio", () => {
    const image = {
      purpose: "invitation" as const,
      usageConsentAt: "2026-09-24T12:00:00.000Z",
      mimeType: "image/png",
      assetIntent: "gallery",
      approvedAlt: "Flores",
      approvedCaption: null,
      focalPoint: null,
      cropMode: null,
      audioTitle: null,
      audioArtist: null,
    };
    expect(normalizeProjectAssetIntent({ ...image, displayOrder: "24" })).toEqual({ valid: false });
    expect(normalizeProjectAssetIntent({
      ...image,
      mimeType: "audio/mpeg",
      assetIntent: "audio",
      displayOrder: null,
      approvedAlt: null,
      audioTitle: "Vals de Ana",
      audioArtist: "Orquesta",
    })).toMatchObject({ valid: true, data: { assetIntent: "audio", audioTitle: "Vals de Ana" } });
  });
});
