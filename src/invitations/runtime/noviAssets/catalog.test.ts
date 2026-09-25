import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  getNoviAsset,
  isNoviAssetPlacementAllowed,
  NOVI_ASSET_CATALOG,
  NOVI_ASSET_CATALOG_VERSION,
  NOVI_ASSET_FORMATS,
  NOVI_ASSET_KEYS,
  NOVI_DECORATION_PLACEMENTS,
} from "./catalog";

describe("Novi asset catalog", () => {
  it("is exhaustive, versioned, package-owned, and backed by local files", () => {
    expect(NOVI_ASSET_CATALOG.map((asset) => asset.assetKey)).toEqual(NOVI_ASSET_KEYS);
    expect(new Set(NOVI_ASSET_KEYS).size).toBe(NOVI_ASSET_KEYS.length);

    for (const asset of NOVI_ASSET_CATALOG) {
      expect(asset.catalogVersion).toBe(NOVI_ASSET_CATALOG_VERSION);
      expect(asset.role).toBe("decoration");
      expect(asset.provenance).toBe("Novi original");
      expect(asset.license).toBe("Novi original");
      expect(asset.dimensions.width).toBeGreaterThan(0);
      expect(asset.dimensions.height).toBeGreaterThan(0);
      expect(asset.aspectRatio).toBeGreaterThan(0);
      expect(asset.allowedPlacements.length).toBeGreaterThan(0);
      expect(existsSync(join(process.cwd(), "public", asset.source))).toBe(true);
    }
  });

  it("records the real intrinsic dimensions and alpha channel of PNG decoration", () => {
    for (const asset of NOVI_ASSET_CATALOG.filter((asset) => asset.format === "png")) {
      const png = readFileSync(join(process.cwd(), "public", asset.source));

      expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(png.subarray(12, 16).toString("ascii")).toBe("IHDR");
      expect(png.readUInt32BE(16)).toBe(asset.dimensions.width);
      expect(png.readUInt32BE(20)).toBe(asset.dimensions.height);
      expect(png[25]).toBe(6); // PNG RGBA color type.
      expect(asset.transparency).toBe("alpha");
    }
    expect(NOVI_ASSET_FORMATS).toEqual(["png", "webp", "svg"]);
  });

  it("covers each closed semantic placement without project asset identities", () => {
    const placements = new Set(NOVI_ASSET_CATALOG.flatMap((asset) => asset.allowedPlacements));

    expect([...placements].sort()).toEqual([...NOVI_DECORATION_PLACEMENTS].sort());
    expect(getNoviAsset("gardenia-corners-v1")?.source).toBe("/novi-assets/v1/gardenia-corners.png");
    expect(getNoviAsset("project-assets/foreign-id")).toBeNull();
    expect(isNoviAssetPlacementAllowed("gardenia-corners-v1", "hero-corners")).toBe(true);
    expect(isNoviAssetPlacementAllowed("gardenia-corners-v1", "background-texture")).toBe(false);
  });
});
