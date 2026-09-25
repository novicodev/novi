import { z } from "zod";

export const NOVI_ASSET_CATALOG_VERSION = 1 as const;

export const NOVI_ASSET_FORMATS = ["png", "webp", "svg"] as const;
export type NoviAssetFormat = (typeof NOVI_ASSET_FORMATS)[number];
export const NoviAssetFormatSchema = z.enum(NOVI_ASSET_FORMATS);

export const NOVI_DECORATION_PLACEMENTS = [
  "hero-corners",
  "section-divider",
  "section-ornament",
  "background-texture",
] as const;

export type NoviDecorationPlacement = (typeof NOVI_DECORATION_PLACEMENTS)[number];

export const NOVI_ASSET_KEYS = [
  "gardenia-corners-v1",
  "watercolor-wash-v1",
  "champagne-arc-divider-v1",
  "champagne-star-ornament-v1",
] as const;

export type NoviAssetKey = (typeof NOVI_ASSET_KEYS)[number];
export const NoviAssetKeySchema = z.enum(NOVI_ASSET_KEYS);

export type NoviAssetManifestEntry = {
  assetKey: NoviAssetKey;
  catalogVersion: typeof NOVI_ASSET_CATALOG_VERSION;
  role: "decoration";
  format: NoviAssetFormat;
  source: `/novi-assets/v1/${string}`;
  dimensions: { width: number; height: number };
  aspectRatio: number;
  transparency: "alpha" | "none";
  provenance: "Novi original";
  license: "Novi original";
  allowedPlacements: readonly NoviDecorationPlacement[];
};

/**
 * Closed, versioned Novi-owned media. These paths are package assets, not
 * Storage objects, project assets, or caller-provided URLs.
 */
export const NOVI_ASSET_CATALOG = [
  {
    assetKey: "gardenia-corners-v1",
    catalogVersion: 1,
    role: "decoration",
    format: "png",
    source: "/novi-assets/v1/gardenia-corners.png",
    dimensions: { width: 1254, height: 1254 },
    aspectRatio: 1,
    transparency: "alpha",
    provenance: "Novi original",
    license: "Novi original",
    allowedPlacements: ["hero-corners"],
  },
  {
    assetKey: "watercolor-wash-v1",
    catalogVersion: 1,
    role: "decoration",
    format: "png",
    source: "/novi-assets/v1/watercolor-wash.png",
    dimensions: { width: 1254, height: 1254 },
    aspectRatio: 1,
    transparency: "alpha",
    provenance: "Novi original",
    license: "Novi original",
    allowedPlacements: ["background-texture"],
  },
  {
    assetKey: "champagne-arc-divider-v1",
    catalogVersion: 1,
    role: "decoration",
    format: "svg",
    source: "/novi-assets/v1/champagne-arc-divider.svg",
    dimensions: { width: 960, height: 80 },
    aspectRatio: 12,
    transparency: "alpha",
    provenance: "Novi original",
    license: "Novi original",
    allowedPlacements: ["section-divider"],
  },
  {
    assetKey: "champagne-star-ornament-v1",
    catalogVersion: 1,
    role: "decoration",
    format: "svg",
    source: "/novi-assets/v1/champagne-star-ornament.svg",
    dimensions: { width: 160, height: 160 },
    aspectRatio: 1,
    transparency: "alpha",
    provenance: "Novi original",
    license: "Novi original",
    allowedPlacements: ["section-ornament"],
  },
] as const satisfies readonly NoviAssetManifestEntry[];

export function getNoviAsset(assetKey: string): NoviAssetManifestEntry | null {
  return NOVI_ASSET_CATALOG.find((asset) => asset.assetKey === assetKey) ?? null;
}

export function isNoviAssetPlacementAllowed(
  assetKey: string,
  placement: NoviDecorationPlacement,
): boolean {
  return getNoviAsset(assetKey)?.allowedPlacements.includes(placement) ?? false;
}
