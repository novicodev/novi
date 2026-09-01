/**
 * Project asset storage helpers — pure, testable.
 *
 * SDD: novi-project-brief-collaboration — task 3.3 (Slice 3).
 *
 * Contract (project-collaboration spec, "Project Asset Metadata"):
 * - Assets belong to a project and store safe metadata (storage path,
 *   filename, MIME type, byte size, timestamps).
 * - Paths MUST be contained within a project-owned prefix
 *   (projects/{projectId}/...). The ACTION layer enforces containment via
 *   validateAssetPath (project-brief/action-helpers.ts) — this module builds the canonical
 *   path and validates upload shape.
 * - MIME and size limits enforced server-side.
 * - Invitation asset paths under events/{eventId}/... MUST remain unchanged:
 *   this module never touches the invitation-assets bucket.
 */

export const PROJECT_ASSETS_BUCKET = "project-assets" as const;

export const MAX_PROJECT_ASSET_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_PROJECT_ASSET_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
] as const;

export type ProjectAssetMime = (typeof ALLOWED_PROJECT_ASSET_MIME)[number];

export type ProjectAssetValidationError =
  | "FILE_TOO_LARGE"
  | "INVALID_MIME_TYPE"
  | "INVALID_FILE";

export type ProjectAssetValidationResult =
  | { valid: true }
  | { valid: false; reason: ProjectAssetValidationError };

/**
 * Build the canonical Storage object key for a project asset:
 * {projectId}/assets/{uuid}.{ext} inside the project-assets bucket. Always
 * under the project-owned prefix so the action-layer containment check
 * (validateAssetPath — path must start with {projectId}/) passes.
 */
export function projectAssetPath(
  projectId: string,
  uuid: string,
  ext: string,
): string {
  const cleanExt = sanitizeExtension(ext);
  return `${projectId}/assets/${uuid}.${cleanExt}`;
}

/**
 * Sanitize a file extension: strip leading dots, lowercase, drop
 * non-alphanumeric characters; fall back to `bin` when nothing remains.
 */
export function sanitizeExtension(ext: string): string {
  const clean = ext.replace(/^\./, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return clean || "bin";
}

/**
 * Validate an upload's MIME type and byte size server-side (bounds the
 * project_assets metadata + the Storage object). Empty files are rejected.
 */
export function validateProjectAssetUpload(file: {
  size: number;
  type: string;
}): ProjectAssetValidationResult {
  if (!file || file.size <= 0) {
    return { valid: false, reason: "INVALID_FILE" };
  }
  if (file.size > MAX_PROJECT_ASSET_BYTES) {
    return { valid: false, reason: "FILE_TOO_LARGE" };
  }
  if (
    !ALLOWED_PROJECT_ASSET_MIME.includes(
      file.type as ProjectAssetMime,
    )
  ) {
    return { valid: false, reason: "INVALID_MIME_TYPE" };
  }
  return { valid: true };
}