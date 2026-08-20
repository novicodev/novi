export const GALLERY_MAX_IMAGES = 12;
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export type UploadValidationError =
  | "GALLERY_FULL"
  | "FILE_TOO_LARGE"
  | "INVALID_MIME_TYPE"
  | "INVALID_FILE";

export type UploadValidationResult =
  | { valid: true }
  | { valid: false; reason: UploadValidationError };

export function validateGalleryUpload(
  currentCount: number,
  file: File
): UploadValidationResult {
  if (currentCount >= GALLERY_MAX_IMAGES) {
    return { valid: false, reason: "GALLERY_FULL" };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { valid: false, reason: "FILE_TOO_LARGE" };
  }
  if (
    !ALLOWED_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_MIME_TYPES)[number]
    )
  ) {
    return { valid: false, reason: "INVALID_MIME_TYPE" };
  }
  return { valid: true };
}

export function getFileExtension(fileName: string): string {
  const parts = fileName.split(".");
  if (parts.length < 2) return "jpg";
  const ext = parts.pop()!.toLowerCase();
  // sanitize
  return ext.replace(/[^a-z0-9]/g, "") || "jpg";
}
