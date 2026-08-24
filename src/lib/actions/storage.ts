"use server";

import { randomUUID } from "crypto";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import {
  INVITATION_ASSETS_BUCKET,
  galleryPath,
  heroPath,
  publicAssetUrl,
} from "@/lib/storage/paths";
import {
  ALLOWED_MIME_TYPES,
  GALLERY_MAX_IMAGES,
  MAX_FILE_SIZE_BYTES,
  getFileExtension,
} from "@/lib/storage/upload";
import { InvitationConfigSchema } from "@/lib/validation/invitation";

import type { ActionResult } from "./events";

export type UploadKind = "gallery" | "hero";

export type UploadResult = {
  path: string;
  publicUrl: string;
};

/**
 * Upload a gallery/hero image to Supabase Storage.
 * Validations:
 * - MIME must be image/* (allowed: jpeg/png/webp/gif)
 * - File size <= 5 MB
 * - Gallery: current gallery count < 12 (checked against draft_config in DB to avoid stale client state)
 * Generates path events/{eventId}/{gallery|hero}/{uuid}.{ext} and uploads to
 * bucket `invitation-assets`. Returns publicUrl for immediate preview.
 */
export async function uploadGalleryImage(
  eventId: string,
  formData: FormData
): Promise<ActionResult<UploadResult>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };

  const file = formData.get("file") as File | null;
  const kind = (formData.get("kind") as UploadKind | null) ?? "gallery";

  if (!file || !(file instanceof File) || file.size === 0) {
    return { success: false, error: "No file provided", code: "INVALID_FILE" };
  }

  // MIME validation
  if (
    !ALLOWED_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_MIME_TYPES)[number]
    )
  ) {
    return {
      success: false,
      error: `Invalid MIME type: ${file.type}. Allowed: ${ALLOWED_MIME_TYPES.join(", ")}`,
      code: "INVALID_MIME_TYPE",
    };
  }

  // Size validation
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      success: false,
      error: `File too large: ${file.size} bytes. Max ${MAX_FILE_SIZE_BYTES} bytes (5 MB)`,
      code: "FILE_TOO_LARGE",
    };
  }

  // Gallery limit — only for gallery uploads
  if (kind === "gallery") {
    const { data: event, error: fetchError } = await supabase
      .from("events")
      .select("draft_config")
      .eq("id", eventId)
      .maybeSingle();

    if (fetchError) {
      return { success: false, error: fetchError.message, code: "DB_ERROR" };
    }

    if (event?.draft_config) {
      const parsed = InvitationConfigSchema.safeParse(event.draft_config);
      if (parsed.success && parsed.data.gallery.length >= GALLERY_MAX_IMAGES) {
        return {
          success: false,
          error: `Gallery is full (max ${GALLERY_MAX_IMAGES} images)`,
          code: "GALLERY_LIMIT",
        };
      }
    }
  }

  const ext = getFileExtension(file.name);
  const uuid = randomUUID();
  const objectPath =
    kind === "hero"
      ? heroPath(eventId, uuid, ext)
      : galleryPath(eventId, uuid, ext);

  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from(INVITATION_ASSETS_BUCKET)
    .upload(objectPath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return { success: false, error: uploadError.message, code: "STORAGE_ERROR" };
  }

  const publicUrl = publicAssetUrl(objectPath);

  return { success: true, data: { path: objectPath, publicUrl } };
}
