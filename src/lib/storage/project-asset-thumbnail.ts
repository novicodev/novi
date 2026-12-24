import "server-only";
import sharp from "sharp";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/events";
import { PROJECT_ASSETS_BUCKET } from "./project-assets";
import { findReadableAsset } from "./project-asset-recovery";

/** Twice the widest card of the admin grid, for high-density screens. */
const THUMBNAIL_WIDTH = 640;

/**
 * A light WebP copy of a private project image, made on request. It does not
 * use Supabase image transformations, which the free plan does not include.
 */
export async function getProjectAssetThumbnail(projectId: string, assetId: string): Promise<ActionResult<Buffer>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  try {
    const client = createServiceRoleClient();
    const found = await findReadableAsset(client, projectId, assetId);
    if (!found.success) return found;
    const { data: original, error } = await client.storage.from(PROJECT_ASSETS_BUCKET).download(found.data.storage_path);
    if (error || !original) return { success: false, error: "No pudimos abrir la foto. Reintenta.", code: "STORAGE_ERROR" };
    // Browsers show slightly damaged photos, so the copy tolerates them too.
    const thumbnail = await sharp(await original.arrayBuffer(), { failOn: "none" })
      .rotate() // Phones store the orientation in EXIF, which the copy drops.
      .resize({ width: THUMBNAIL_WIDTH, withoutEnlargement: true })
      .webp({ quality: 72 })
      .toBuffer();
    return { success: true, data: thumbnail };
  } catch {
    return { success: false, error: "No pudimos preparar la vista previa.", code: "READ_ERROR" };
  }
}
