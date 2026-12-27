"use server";

/**
 * Project asset metadata/storage actions — server-side only.
 *
 * SDD: novi-project-brief-collaboration — task 3.3 (Slice 3).
 *
 * Contract (project-collaboration spec, "Project Asset Metadata"):
 * - Assets belong to a project; the metadata row records storage_path,
 *   filename, mime_type, byte_size and timestamps.
 * - Paths MUST be contained within the project-owned prefix
 *   (projects/{projectId}/...) — enforced server-side with validateAssetPath
 *   (the action-layer helper from project-brief/action-helpers.ts; storage internals are
 *   NOT rebuilt here).
 * - MIME and size limits enforced server-side BEFORE any write.
 * - A durable operation records every object before upload; incomplete work
 *   remains visible and recoverable without unsafe best-effort compensation.
 * - Invitation asset paths (events/{eventId}/... in invitation-assets) are
 *   untouched — this action only writes under projects/{projectId}/... in
 *   the project-assets bucket.
 *
 * Security: every action runs the pre-fetch admin gate (fail closed) BEFORE
 * any data access, then uses the service-role client for RLS bypass.
 */

import { createServiceRoleClient } from "@/lib/supabase/server";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { validateAssetPath } from "@/lib/project-brief/action-helpers";
import {
  CREATIVE_PROJECT_ASSET_PURPOSE_FILTER,
  projectAssetPath,
  classifyProjectAsset,
  normalizeProjectAssetIntent,
  validateProjectAssetUpload,
} from "@/lib/storage/project-assets";
import { AssetOperationIdSchema, uploadRecoverableAsset, findReadableAsset, findRecoverableAsset, deleteRecoverableAsset, pendingAssetOperations, isCreativeAsset } from "@/lib/storage/project-asset-recovery";
import type { ActionResult } from "./events";

export interface ProjectAssetRow {
  recovery_state?: "pending" | "deleting";
  id: string;
  project_id: string;
  storage_path: string;
  filename: string;
  mime_type: string;
  byte_size: number;
  created_at: string;
  purpose: "invitation" | "reference" | null;
  usage_consent_at: string | null;
  asset_intent: "hero" | "gallery" | "audio" | "logo" | null;
  display_order: number | null;
  approved_alt: string | null;
  approved_caption: string | null;
  focal_point: "top-left" | "top" | "top-right" | "left" | "center" | "right" | "bottom-left" | "bottom" | "bottom-right" | null;
  crop_mode: "cover" | "contain" | null;
  audio_title: string | null;
  audio_artist: string | null;
}

// ── listProjectAssets ──────────────────────────────────────────────────────

/**
 * List a project's asset metadata (newest first). Read-only, gated.
 */
export async function listProjectAssets(
  projectId: string,
): Promise<ActionResult<ProjectAssetRow[]>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) {
    return { success: false, error: gate.error, code: gate.code };
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  const [{ data, error }, pending] = await Promise.all([
    supabase
      .from("project_assets")
      .select("*")
      .eq("project_id", projectId)
      .or(CREATIVE_PROJECT_ASSET_PURPOSE_FILTER)
      .order("created_at", { ascending: false }),
    pendingAssetOperations(supabase, projectId),
  ]);

  if (error) {
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  if (!pending.success) return pending;
  const merged = new Map((data ?? []).map((row) => [row.id, row]));
  for (const row of pending.data) merged.set(String(row.id), row);
  return { success: true, data: [...merged.values()] as ProjectAssetRow[] };
}

// ── uploadProjectAsset ─────────────────────────────────────────────────────

/** Reserve a recoverable operation before uploading any bytes. */
export async function uploadProjectAsset(
  projectId: string,
  formData: FormData,
): Promise<ActionResult<{ asset_id: string; storage_path: string }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) {
    return { success: false, error: gate.error, code: gate.code };
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  const file = formData.get("file") as File | null;
  if (!file || !(file instanceof File) || file.size === 0) {
    return { success: false, error: "No file provided", code: "INVALID_FILE" };
  }
  const classification = classifyProjectAsset({ purpose: formData.get("purpose"), usageConsent: formData.get("usageConsent") });
  if (!classification.valid) return { success: false, error: "Clasificación o autorización inválida", code: "INVALID_CLASSIFICATION" };

  // Server-side MIME/size/filename validation BEFORE any write.
  const validation = validateProjectAssetUpload(file);
  if (!validation.valid) {
    if (validation.reason === "INVALID_MIME_TYPE") {
      return {
        success: false,
        error: `Invalid MIME type: ${file.type}`,
        code: "INVALID_MIME_TYPE",
      };
    }
    if (validation.reason === "FILE_TOO_LARGE") {
      return {
        success: false,
        error: "File too large",
        code: "FILE_TOO_LARGE",
      };
    }
    if (validation.reason === "FILE_NAME_TOO_LONG") {
      return {
        success: false,
        error: "Filename too long",
        code: "FILE_NAME_TOO_LONG",
      };
    }
    return { success: false, error: "Invalid file", code: "INVALID_FILE" };
  }

  const operation = AssetOperationIdSchema.safeParse(formData.get("operationId"));
  if (!operation.success) return { success: false, error: "Identificador de carga inválido", code: "VALIDATION_ERROR" };
  const uuid = operation.data;
  const ext = file.name.split(".").pop() ?? "";
  const objectPath = projectAssetPath(projectId, uuid, ext);

  // Defense in depth: the path MUST be contained within the project prefix
  // (action-layer validateAssetPath — never trust client paths).
  if (!validateAssetPath(projectId, objectPath)) {
    return { success: false, error: "Invalid asset path", code: "INVALID_PATH" };
  }

  const result = await uploadRecoverableAsset(supabase, {
    id: uuid, project_id: projectId, storage_path: objectPath, filename: file.name,
    mime_type: file.type, byte_size: file.size, purpose: classification.purpose,
    usage_consent_at: classification.usageConsentAt,
  }, Buffer.from(await file.arrayBuffer()));
  if (!result.success) return result;
  return { success: true, data: { asset_id: result.data.id, storage_path: objectPath } };
}

/**
 * Review one already-uploaded project asset before it can be resolved by a
 * runtime. The row is first read under the claimed project to make cross-
 * project intent assignment fail closed, then updated with the same scope.
 */
export async function updateProjectAssetIntent(
  projectId: string,
  assetId: string,
  formData: FormData,
): Promise<ActionResult<{ asset_id: string }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  const { data: asset, error: fetchError } = await supabase
    .from("project_assets")
    .select("id, purpose, usage_consent_at, mime_type, approved_caption, focal_point, crop_mode, audio_title, audio_artist")
    .eq("id", assetId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (fetchError) return { success: false, error: fetchError.message, code: "DB_ERROR" };
  if (!asset) return { success: false, error: "Asset not found", code: "NOT_FOUND" };

  // The admin form only edits intent, order and alt. A field it does not send
  // keeps its stored value; an empty one clears it.
  const submitted = (name: string, stored: string | null | undefined) => formData.has(name) ? formData.get(name) : stored ?? null;
  const assetIntent = formData.get("assetIntent");
  // A logo is never cropped, so a photo's stored "cover" does not carry over.
  const storedCrop = assetIntent === "logo" && asset.crop_mode === "cover" ? null : asset.crop_mode;
  const intent = normalizeProjectAssetIntent({
    purpose: asset.purpose as "invitation" | "reference" | null,
    usageConsentAt: asset.usage_consent_at,
    mimeType: asset.mime_type,
    assetIntent,
    displayOrder: formData.get("displayOrder"),
    approvedAlt: formData.get("approvedAlt"),
    approvedCaption: submitted("approvedCaption", asset.approved_caption),
    focalPoint: submitted("focalPoint", asset.focal_point),
    cropMode: submitted("cropMode", storedCrop),
    audioTitle: submitted("audioTitle", asset.audio_title),
    audioArtist: submitted("audioArtist", asset.audio_artist),
  });
  if (!intent.valid) return { success: false, error: asset.mime_type.startsWith("audio/") ? "Revisa el uso y el título de la canción." : "Revisa el uso, el orden y la descripción de la foto.", code: "INVALID_INTENT" };

  const { error: updateError } = await supabase
    .from("project_assets")
    .update({
      asset_intent: intent.data.assetIntent,
      display_order: intent.data.displayOrder,
      approved_alt: intent.data.approvedAlt,
      approved_caption: intent.data.approvedCaption,
      focal_point: intent.data.focalPoint,
      crop_mode: intent.data.cropMode,
      audio_title: intent.data.audioTitle,
      audio_artist: intent.data.audioArtist,
    })
    .eq("id", assetId)
    .eq("project_id", projectId);
  if (updateError?.code === "23505" && intent.data.assetIntent === "audio") return { success: false, error: "Este proyecto ya tiene una canción. Quítale el uso a la otra primero.", code: "CONFLICT" };
  if (updateError) return { success: false, error: updateError.message, code: "DB_ERROR" };
  return { success: true, data: { asset_id: assetId } };
}

// ── deleteProjectAsset ─────────────────────────────────────────────────────

/**
 * Delete a project asset: removes the metadata row and the storage object.
 */
export async function deleteProjectAsset(
  projectId: string,
  assetId: string,
): Promise<ActionResult<{ asset_id: string }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) {
    return { success: false, error: gate.error, code: gate.code };
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  const found = await findRecoverableAsset(supabase, projectId, assetId);
  if (!found.success) return found;
  if (!found.data || !isCreativeAsset(projectId, found.data)) {
    return { success: false, error: "Archivo no encontrado", code: "NOT_FOUND" };
  }
  const result = await deleteRecoverableAsset(supabase, projectId, assetId);
  return result.success ? { success: true, data: { asset_id: result.data.id } } : result;
}

/** Private read; never accepts a bucket or object path from the caller. */
export async function getProjectAssetOriginal(projectId: string, assetId: string, download = false): Promise<ActionResult<{ url: string }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  try {
    const client = createServiceRoleClient();
    const found = await findReadableAsset(client, projectId, assetId);
    if (!found.success) return found;
    const asset = found.data;
    const { data, error: signError } = await client.storage.from("project-assets").createSignedUrl(asset.storage_path, 60, download ? { download: asset.filename } : undefined);
    if (signError || !data) return { success: false, error: "No pudimos abrir el original. Reintenta.", code: "STORAGE_ERROR" };
    return { success: true, data: { url: data.signedUrl } };
  } catch {
    return { success: false, error: "No pudimos abrir el original. Reintenta.", code: "READ_ERROR" };
  }
}
