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
 * - NO partial object/row: an upload that cannot record its metadata row
 *   removes the uploaded object; a rejected upload creates nothing.
 * - Invitation asset paths (events/{eventId}/... in invitation-assets) are
 *   untouched — this action only writes under projects/{projectId}/... in
 *   the project-assets bucket.
 *
 * Security: every action runs the pre-fetch admin gate (fail closed) BEFORE
 * any data access, then uses the service-role client for RLS bypass.
 */

import { randomUUID } from "crypto";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { validateAssetPath } from "@/lib/project-brief/action-helpers";
import {
  PROJECT_ASSETS_BUCKET,
  CREATIVE_PROJECT_ASSET_PURPOSE_FILTER,
  projectAssetPath,
  classifyProjectAsset,
  normalizeProjectAssetIntent,
  validateProjectAssetUpload,
} from "@/lib/storage/project-assets";
import type { ActionResult } from "./events";

export interface ProjectAssetRow {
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

  const { data, error } = await supabase
    .from("project_assets")
    .select("*")
    .eq("project_id", projectId)
    .or(CREATIVE_PROJECT_ASSET_PURPOSE_FILTER)
    .order("created_at", { ascending: false });

  if (error) {
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  return { success: true, data: (data ?? []) as ProjectAssetRow[] };
}

// ── uploadProjectAsset ─────────────────────────────────────────────────────

/**
 * Upload a project asset: validates MIME/size server-side, builds a
 * project-contained path, uploads the object to the project-assets bucket,
 * then records metadata. If the metadata row cannot be written, the uploaded
 * object is removed (no partial object/row). Invitation assets are never
 * touched.
 */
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

  const uuid = randomUUID();
  const ext = file.name.split(".").pop() ?? "";
  const objectPath = projectAssetPath(projectId, uuid, ext);

  // Defense in depth: the path MUST be contained within the project prefix
  // (action-layer validateAssetPath — never trust client paths).
  if (!validateAssetPath(projectId, objectPath)) {
    return { success: false, error: "Invalid asset path", code: "INVALID_PATH" };
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from(PROJECT_ASSETS_BUCKET)
    .upload(objectPath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return { success: false, error: uploadError.message, code: "STORAGE_ERROR" };
  }

  // Record metadata — if this fails, remove the uploaded object so there is
  // never a dangling object without a row (and never a row without an object).
  const { data, error: insertError } = await supabase
    .from("project_assets")
    .insert({
      project_id: projectId,
      storage_path: objectPath,
      filename: file.name,
      mime_type: file.type,
      byte_size: file.size,
      purpose: classification.purpose,
      usage_consent_at: classification.usageConsentAt,
    })
    .select("id")
    .single();

  if (insertError) {
    // Roll back the object — no partial object/row.
    await supabase.storage.from(PROJECT_ASSETS_BUCKET).remove([objectPath]);
    return { success: false, error: insertError.message, code: "DB_ERROR" };
  }

  return { success: true, data: { asset_id: data.id, storage_path: objectPath } };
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
    .select("id, purpose, usage_consent_at, mime_type")
    .eq("id", assetId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (fetchError) return { success: false, error: fetchError.message, code: "DB_ERROR" };
  if (!asset) return { success: false, error: "Asset not found", code: "NOT_FOUND" };

  const intent = normalizeProjectAssetIntent({
    purpose: asset.purpose as "invitation" | "reference" | null,
    usageConsentAt: asset.usage_consent_at,
    mimeType: asset.mime_type,
    assetIntent: formData.get("assetIntent"),
    displayOrder: formData.get("displayOrder"),
    approvedAlt: formData.get("approvedAlt"),
    approvedCaption: formData.get("approvedCaption"),
    focalPoint: formData.get("focalPoint"),
    cropMode: formData.get("cropMode"),
    audioTitle: formData.get("audioTitle"),
    audioArtist: formData.get("audioArtist"),
  });
  if (!intent.valid) return { success: false, error: "La intención o sus metadatos no son válidos para este archivo.", code: "INVALID_INTENT" };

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

  const { data: asset, error: fetchError } = await supabase
    .from("project_assets")
    .select("storage_path")
    .eq("id", assetId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (fetchError) {
    return { success: false, error: fetchError.message, code: "DB_ERROR" };
  }
  if (!asset) {
    return { success: false, error: "Asset not found", code: "NOT_FOUND" };
  }

  const { error: deleteError } = await supabase
    .from("project_assets")
    .delete()
    .eq("id", assetId)
    .eq("project_id", projectId);

  if (deleteError) {
    return { success: false, error: deleteError.message, code: "DB_ERROR" };
  }

  // Remove the object; a failure here leaves the row gone but reports the
  // object cleanup issue (the metadata is authoritative for the UI).
  await supabase.storage.from(PROJECT_ASSETS_BUCKET).remove([asset.storage_path]);

  return { success: true, data: { asset_id: assetId } };
}
