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

/** Cap on the client-supplied metadata filename (display-only; path is a server UUID). */
export const MAX_PROJECT_ASSET_FILENAME_LENGTH = 255;

export const ALLOWED_PROJECT_ASSET_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "audio/mpeg",
  "audio/mp4",
  "audio/ogg",
  "application/pdf",
] as const;

export type ProjectAssetMime = (typeof ALLOWED_PROJECT_ASSET_MIME)[number];

export const PROJECT_ASSET_PURPOSES = ["invitation", "reference"] as const;
export type ProjectAssetPurpose = (typeof PROJECT_ASSET_PURPOSES)[number];

/**
 * A project asset has at most one explicit media intent. These are source
 * metadata only: a runtime capability still decides whether an intent is
 * executable and publishable.
 */
export const PROJECT_ASSET_INTENTS = ["hero", "gallery", "audio", "logo"] as const;
export type ProjectAssetIntent = (typeof PROJECT_ASSET_INTENTS)[number];

export const PROJECT_ASSET_FOCAL_POINTS = [
  "top-left", "top", "top-right", "left", "center", "right", "bottom-left", "bottom", "bottom-right",
] as const;
export type ProjectAssetFocalPoint = (typeof PROJECT_ASSET_FOCAL_POINTS)[number];

export const PROJECT_ASSET_CROP_MODES = ["cover", "contain"] as const;
export type ProjectAssetCropMode = (typeof PROJECT_ASSET_CROP_MODES)[number];

export type ProjectAssetIntentFields = {
  assetIntent: ProjectAssetIntent | null;
  displayOrder: number | null;
  approvedAlt: string | null;
  approvedCaption: string | null;
  focalPoint: ProjectAssetFocalPoint | null;
  cropMode: ProjectAssetCropMode | null;
  audioTitle: string | null;
  audioArtist: string | null;
};

const IMAGE_PROJECT_ASSET_MIME: readonly ProjectAssetMime[] = [
  "image/jpeg", "image/png", "image/webp", "image/gif",
];
const AUDIO_PROJECT_ASSET_MIME: readonly ProjectAssetMime[] = ["audio/mpeg", "audio/mp4", "audio/ogg"];

function optionalText(value: FormDataEntryValue | null, maximum: number): string | null | undefined {
  if (value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  return normalized.length > 0 && normalized.length <= maximum ? normalized : undefined;
}

function isFilenameLike(value: string): boolean {
  return /\.(?:jpe?g|png|webp|gif|mp3|m4a|ogg|pdf)$/i.test(value);
}

function optionalChoice<T extends string>(value: FormDataEntryValue | null, values: readonly T[]): T | null | undefined {
  if (value === null || value === "") return null;
  return typeof value === "string" && values.includes(value as T) ? value as T : undefined;
}

/**
 * Normalizes the deliberately small semantic-intent vocabulary. Filenames,
 * upload order and MIME types never infer an intent; MIME only validates an
 * intent that an authorized reviewer explicitly selected.
 */
export function normalizeProjectAssetIntent(input: {
  purpose: ProjectAssetPurpose | null;
  usageConsentAt: string | null;
  mimeType: string;
  assetIntent: FormDataEntryValue | null;
  displayOrder: FormDataEntryValue | null;
  approvedAlt: FormDataEntryValue | null;
  approvedCaption: FormDataEntryValue | null;
  focalPoint: FormDataEntryValue | null;
  cropMode: FormDataEntryValue | null;
  audioTitle: FormDataEntryValue | null;
  audioArtist: FormDataEntryValue | null;
}): { valid: true; data: ProjectAssetIntentFields } | { valid: false } {
  const intent = optionalChoice(input.assetIntent, PROJECT_ASSET_INTENTS);
  if (intent === undefined) return { valid: false };
  if (intent === null) {
    return {
      valid: true,
      data: { assetIntent: null, displayOrder: null, approvedAlt: null, approvedCaption: null, focalPoint: null, cropMode: null, audioTitle: null, audioArtist: null },
    };
  }
  if (input.purpose !== "invitation" || !input.usageConsentAt || Number.isNaN(Date.parse(input.usageConsentAt))) return { valid: false };

  const isImage = IMAGE_PROJECT_ASSET_MIME.includes(input.mimeType as ProjectAssetMime);
  const isAudio = AUDIO_PROJECT_ASSET_MIME.includes(input.mimeType as ProjectAssetMime);
  if ((intent === "audio" && !isAudio) || (intent !== "audio" && !isImage)) return { valid: false };

  const approvedAlt = optionalText(input.approvedAlt, 300);
  const approvedCaption = optionalText(input.approvedCaption, 300);
  const focalPoint = optionalChoice(input.focalPoint, PROJECT_ASSET_FOCAL_POINTS);
  const cropMode = optionalChoice(input.cropMode, PROJECT_ASSET_CROP_MODES);
  const audioTitle = optionalText(input.audioTitle, 160);
  const audioArtist = optionalText(input.audioArtist, 160);
  if ([approvedAlt, approvedCaption, focalPoint, cropMode, audioTitle, audioArtist].some((value) => value === undefined)) return { valid: false };

  if (intent === "audio") {
    if (!audioTitle || approvedAlt || approvedCaption || focalPoint || cropMode) return { valid: false };
    return {
      valid: true,
      data: { assetIntent: intent, displayOrder: null, approvedAlt: null, approvedCaption: null, focalPoint: null, cropMode: null, audioTitle, audioArtist: audioArtist ?? null },
    };
  }
  if (!approvedAlt || isFilenameLike(approvedAlt) || audioTitle || audioArtist) return { valid: false };
  if (intent === "logo" && cropMode === "cover") return { valid: false };

  let displayOrder: number | null = null;
  if (intent === "gallery") {
    if (typeof input.displayOrder !== "string" || !/^\d+$/.test(input.displayOrder)) return { valid: false };
    displayOrder = Number(input.displayOrder);
    if (!Number.isInteger(displayOrder) || displayOrder > 23) return { valid: false };
  } else if (input.displayOrder !== null && input.displayOrder !== "") {
    return { valid: false };
  }

  return {
    valid: true,
    data: {
      assetIntent: intent,
      displayOrder,
      approvedAlt,
      approvedCaption: approvedCaption ?? null,
      focalPoint: focalPoint ?? null,
      cropMode: cropMode ?? null,
      audioTitle: null,
      audioArtist: null,
    },
  };
}

/**
 * Filter for creative assets. Payment receipts deliberately remain private to
 * the finance flow even though they reuse the same metadata table/bucket.
 */
export const CREATIVE_PROJECT_ASSET_PURPOSE_FILTER = "purpose.is.null,purpose.in.(invitation,reference)";

export function classifyProjectAsset(input: {
  purpose: FormDataEntryValue | null;
  usageConsent: FormDataEntryValue | null;
}): { valid: true; purpose: ProjectAssetPurpose; usageConsentAt: string | null } | { valid: false } {
  if (!PROJECT_ASSET_PURPOSES.includes(input.purpose as ProjectAssetPurpose)) return { valid: false };
  const purpose = input.purpose as ProjectAssetPurpose;
  if (purpose === "invitation" && input.usageConsent !== "true") return { valid: false };
  return { valid: true, purpose, usageConsentAt: purpose === "invitation" ? new Date().toISOString() : null };
}

export type ProjectAssetValidationError =
  | "FILE_TOO_LARGE"
  | "INVALID_MIME_TYPE"
  | "INVALID_FILE"
  | "FILE_NAME_TOO_LONG";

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
 * Validate an upload's MIME type, byte size, and filename length server-side
 * (bounds the project_assets metadata + the Storage object). Empty files and
 * over-long filenames are rejected.
 */
export function validateProjectAssetUpload(file: {
  size: number;
  type: string;
  name?: string;
}): ProjectAssetValidationResult {
  if (!file || file.size <= 0) {
    return { valid: false, reason: "INVALID_FILE" };
  }
  if (file.size > MAX_PROJECT_ASSET_BYTES) {
    return { valid: false, reason: "FILE_TOO_LARGE" };
  }
  if ((file.name?.length ?? 0) > MAX_PROJECT_ASSET_FILENAME_LENGTH) {
    return { valid: false, reason: "FILE_NAME_TOO_LONG" };
  }
  // Traversal-style filenames (../ or absolute) are rejected even when MIME is ok
  if (file.name && (file.name.includes("..") || file.name.includes("/") || file.name.includes("\\"))) {
    return { valid: false, reason: "INVALID_FILE" };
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

// ── Client onboarding extensions (072) ────────────────────────────────────

/** Bounded client asset submission: at most 5 files per onboarding. */
export const MAX_CLIENT_PROJECT_ASSETS = 5 as const;

export type ClientAssetBatchError =
  | "TOO_MANY_FILES"
  | ProjectAssetValidationError;

export type ClientAssetBatchResult =
  | { valid: true }
  | { valid: false; reason: ClientAssetBatchError };

/**
 * Generated client asset path: projects/{projectId}/assets/{uuid}.{ext}
 * Distinct from the legacy admin path (projectId/assets/...) — the client
 * bucket remains private and anon never chooses the prefix.
 */
export function clientProjectAssetPath(
  projectId: string,
  uuid: string,
  ext: string,
): string {
  const cleanExt = sanitizeExtension(ext);
  return `projects/${projectId}/assets/${uuid}.${cleanExt}`;
}

/**
 * Containment check for the client-generated prefix.
 * Must be exactly projects/{projectId}/... and contain no traversal.
 */
export function isClientAssetPathContained(
  projectId: string,
  storagePath: string,
): boolean {
  const normalized = storagePath.replace(/^\/+/, "");
  if (normalized.includes("..")) return false;
  return normalized.startsWith(`projects/${projectId}/`);
}

/**
 * Validate a batch of client-uploaded files: count + per-file MIME/size/name.
 * Zero files is valid (assets are optional).
 */
export function validateClientAssetBatch(
  files: Array<{ size: number; type: string; name?: string }>,
): ClientAssetBatchResult {
  if (files.length > MAX_CLIENT_PROJECT_ASSETS) {
    return { valid: false, reason: "TOO_MANY_FILES" };
  }
  for (const f of files) {
    const r = validateProjectAssetUpload(f);
    if (!r.valid) return r as ClientAssetBatchResult;
  }
  return { valid: true };
}
