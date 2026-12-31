import type { RuntimeAssetRole } from "./types";

const RUNTIME_ASSETS_BUCKET = "runtime-assets";

/**
 * Published Shared Runtime snapshots keep opaque Storage paths. This is the
 * only point where a public URL is derived, after schema validation.
 */
export function publicRuntimeAssetUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  if (!base) return path;
  return `${base}/storage/v1/object/public/${RUNTIME_ASSETS_BUCKET}/${path}`;
}

export function resolvePublishedRuntimeAssets(
  assets: ReadonlyArray<{ path: string; role: RuntimeAssetRole; alt: string }>,
) {
  return assets.map((asset) => ({
    ...asset,
    src: publicRuntimeAssetUrl(asset.path),
  }));
}
