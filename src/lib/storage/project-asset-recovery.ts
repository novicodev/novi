import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { PROJECT_ASSETS_BUCKET, PROJECT_ASSET_PURPOSES } from "./project-assets";

export const AssetOperationIdSchema = z.string().uuid();
type Metadata = Record<string, unknown> & {
  id: string; project_id: string; storage_path: string; filename: string;
  purpose: string | null; asset_intent?: string | null;
};
type Operation = { id: string; project_id: string; metadata: Metadata; state: "pending" | "ready" | "deleting" | "deleted" };
type Result<T> = { success: true; data: T } | { success: false; error: string; code: string };
const failure = (code: string, error: string): Result<never> => ({ success: false, code, error });

export function isCreativeAsset(projectId: string, metadata: Pick<Metadata, "storage_path" | "purpose">): boolean {
  const path = metadata.storage_path;
  return (metadata.purpose === null || PROJECT_ASSET_PURPOSES.includes(metadata.purpose as "invitation" | "reference"))
    && typeof path === "string" && !path.includes("..") && !path.includes("\\")
    && (path.startsWith(`${projectId}/assets/`) || path.startsWith(`projects/${projectId}/assets/`));
}

/** Only called AFTER the entry point's fresh admin/token and commercial gates. */
export async function uploadRecoverableAsset(client: SupabaseClient, metadata: Metadata, bytes: Buffer, limit?: number): Promise<Result<{ id: string; filename: string }>> {
  if (!isCreativeAsset(metadata.project_id, metadata)) return failure("INVALID_PATH", "Ruta inválida");
  // Consent time changes on retry; the authorization and all other input must agree.
  const fingerprint = createHash("sha256").update(bytes).update(JSON.stringify({ ...metadata, usage_consent_at: Boolean(metadata.usage_consent_at) })).digest("hex");
  try {
    const { data, error } = await client.rpc("reserve_project_asset_upload", {
      p_id: metadata.id, p_project_id: metadata.project_id, p_metadata: metadata,
      p_fingerprint: fingerprint, p_limit: limit ?? null,
    });
    if (error) return failure(error.message.includes("ASSET_LIMIT") ? "ASSET_LIMIT" : "DB_ERROR", error.message.includes("ASSET_LIMIT") ? "Máximo 5 archivos" : "No pudimos preparar la carga. Reintenta con el mismo archivo.");
    const op = data as Operation;
    if (op.state === "ready") return { success: true, data: { id: op.id, filename: op.metadata.filename } };
    if (op.state !== "pending") {
      const cleanup = await deleteRecoverableAsset(client, op.project_id, op.id);
      return cleanup.success ? failure("OPERATION_DELETED", "Esta carga fue eliminada. Selecciona el archivo de nuevo para iniciar otra.") : cleanup;
    }
    const { error: uploadError } = await client.storage.from(PROJECT_ASSETS_BUCKET).upload(metadata.storage_path, bytes, { contentType: String(metadata.mime_type), upsert: false });
    if (uploadError) {
      // A duplicate/lost response is successful ONLY after verifying the bytes.
      const { data: stored, error: readError } = await client.storage.from(PROJECT_ASSETS_BUCKET).download(metadata.storage_path);
      if (readError || !stored || !Buffer.from(await stored.arrayBuffer()).equals(bytes)) {
        return failure("STORAGE_ERROR", "No pudimos confirmar la carga. Conservamos la referencia; reintenta con el mismo archivo o elimina la carga pendiente.");
      }
    }
    const { data: state, error: finalizeError } = await client.rpc("finalize_project_asset_upload", { p_id: op.id, p_project_id: op.project_id });
    if (finalizeError) return failure("DB_ERROR", "El archivo está pendiente de registro. Reintenta con el mismo archivo o elimina la carga pendiente.");
    if (state !== "ready") {
      // Delete won the race. Its immutable path is still recorded even if cleanup fails.
      const cleanup = await deleteRecoverableAsset(client, op.project_id, op.id);
      return cleanup.success ? failure("OPERATION_DELETED", "Esta carga fue eliminada.") : cleanup;
    }
    return { success: true, data: { id: op.id, filename: op.metadata.filename } };
  } catch {
    return failure("RECOVERY_REQUIRED", "No pudimos confirmar la operación. Conservamos su referencia; reintenta.");
  }
}

export async function findRecoverableAsset(client: SupabaseClient, projectId: string, assetId: string): Promise<Result<Metadata | null>> {
  const { data: row, error } = await client.from("project_assets").select("*").eq("id", assetId).eq("project_id", projectId).maybeSingle();
  if (error) return failure("DB_ERROR", "No pudimos consultar el archivo. Reintenta.");
  if (row) return { success: true, data: row as Metadata };
  const { data: op, error: opError } = await client.from("project_asset_operations").select("metadata").eq("id", assetId).eq("project_id", projectId).maybeSingle();
  if (opError) return failure("DB_ERROR", "No pudimos consultar la carga pendiente. Reintenta.");
  return { success: true, data: op?.metadata as Metadata ?? null };
}

/** A finished creative file of this project. Only called AFTER the entry point's admin gate. */
export async function findReadableAsset(client: SupabaseClient, projectId: string, assetId: string): Promise<Result<{ storage_path: string; purpose: string | null; filename: string }>> {
  const [{ data: asset, error }, { data: operation, error: operationError }] = await Promise.all([
    client.from("project_assets").select("storage_path, purpose, filename").eq("project_id", projectId).eq("id", assetId).maybeSingle(),
    client.from("project_asset_operations").select("state").eq("project_id", projectId).eq("id", assetId).maybeSingle(),
  ]);
  if (error) return failure("DB_ERROR", "No pudimos consultar el archivo.");
  if (!asset || !isCreativeAsset(projectId, asset)) return failure("NOT_FOUND", "Archivo no encontrado");
  if (operationError) return failure("DB_ERROR", "No pudimos consultar la operación.");
  if (operation && operation.state !== "ready") return failure("OPERATION_PENDING", "Operación de archivo pendiente");
  return { success: true, data: asset };
}

export async function deleteRecoverableAsset(client: SupabaseClient, projectId: string, assetId: string): Promise<Result<{ id: string }>> {
  try {
    const { data, error } = await client.rpc("begin_project_asset_delete", { p_id: assetId, p_project_id: projectId });
    if (error) return failure("DB_ERROR", "No pudimos preparar el borrado. Reintenta.");
    if (!data) return failure("NOT_FOUND", "Archivo no encontrado");
    const op = data as Operation;
    if (!isCreativeAsset(projectId, op.metadata)) return failure("INVALID_PATH", "Ruta inválida");
    const { error: storageError } = await client.storage.from(PROJECT_ASSETS_BUCKET).remove([op.metadata.storage_path]);
    if (storageError) return failure("STORAGE_ERROR", "No pudimos eliminar el archivo. Conservamos la referencia; vuelve a pulsar Eliminar.");
    const { error: dbError } = await client.rpc("finish_project_asset_delete", { p_id: assetId, p_project_id: projectId });
    if (dbError) return failure("DB_ERROR", "El borrado está pendiente de registro. Vuelve a pulsar Eliminar para completarlo.");
    return { success: true, data: { id: assetId } };
  } catch {
    return failure("RECOVERY_REQUIRED", "No pudimos confirmar el borrado. Conservamos la referencia; vuelve a pulsar Eliminar.");
  }
}

/** Pending entries are visible for recovery, never inserted into runtime sources. */
export async function pendingAssetOperations(client: SupabaseClient, projectId: string): Promise<Result<Record<string, unknown>[]>> {
  const { data, error } = await client.from("project_asset_operations").select("metadata,state,created_at").eq("project_id", projectId).in("state", ["pending", "deleting"]);
  if (error) return failure("DB_ERROR", "No pudimos consultar las cargas pendientes.");
  return { success: true, data: (data ?? []).map((op) => ({ ...op.metadata, created_at: op.created_at, recovery_state: op.state })) };
}

/** Removes unfinished uploads so that they neither reach the client nor use up the file limit. Best effort. */
export async function discardPendingUploads(client: SupabaseClient, projectId: string, matches: (operation: { id: string; deleting: boolean; startedAt: number }) => boolean): Promise<void> {
  const pending = await pendingAssetOperations(client, projectId);
  if (!pending.success) return;
  for (const row of pending.data) {
    const id = String(row.id);
    if (matches({ id, deleting: row.recovery_state === "deleting", startedAt: Date.parse(String(row.created_at)) })) await deleteRecoverableAsset(client, projectId, id);
  }
}

/**
 * Makes a stored, still unassigned photo the main one. Both rows change role in
 * a single statement, so any failure leaves the previous main photo in place.
 */
export async function promoteHeroAsset(client: SupabaseClient, projectId: string, assetId: string, approvedAlt: string): Promise<Result<{ id: string }>> {
  const failed = failure("DB_ERROR", "No pudimos guardar la foto principal. Reintenta.");
  const { data, error } = await client.from("project_assets").select("*").eq("project_id", projectId).or(`id.eq.${assetId},asset_intent.eq.hero`);
  if (error) return failed;
  const next = data.find((row) => row.id === assetId);
  if (!next) return failed;
  if (next.asset_intent === "hero") return { success: true, data: { id: assetId } };
  const previous = data.find((row) => row.asset_intent === "hero");
  // Order matters: the unique index is checked row by row, so the old photo steps down first.
  const { error: swapError } = await client.from("project_assets").upsert([
    ...(previous ? [{ ...previous, asset_intent: null, approved_alt: null, approved_caption: null, focal_point: null, crop_mode: null }] : []),
    { ...next, asset_intent: "hero", approved_alt: approvedAlt },
  ]);
  if (swapError) {
    // The reply may be lost after the change was saved; only discard a photo known to be unused.
    const { data: current } = await client.from("project_assets").select("asset_intent").eq("id", assetId).maybeSingle();
    if (current?.asset_intent !== "hero") {
      if (current) await deleteRecoverableAsset(client, projectId, assetId);
      return failed;
    }
  }
  if (previous) await deleteRecoverableAsset(client, projectId, previous.id);
  return { success: true, data: { id: assetId } };
}
