"use server";

import { createHash } from "crypto";
import { revalidatePath } from "next/cache";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { RegisterManualPaymentSchema } from "@/lib/payments/schemas";
import type { PaymentResult } from "@/lib/payments/types";
import { createServiceRoleClient } from "@/lib/supabase/server";
import {
  paymentReceiptPath,
  sha256,
  validatePaymentReceipt,
} from "@/lib/storage/payment-receipts";
import { PROJECT_ASSETS_BUCKET } from "@/lib/storage/project-assets";

type RegisteredManualPayment = {
  paymentId: string;
  receiptAssetId: string;
  idempotent: boolean;
};

type ExistingManualPayment = {
  id: string;
  receipt_asset_id: string;
  manual_payload_hash: string;
};

function actionError<T>(code: Extract<PaymentResult<T>, { success: false }> ["code"], error: string): PaymentResult<T> {
  return { success: false, code, error };
}

function payloadHash(input: {
  projectId: string;
  operationId: string;
  amount: number;
  paymentType: string;
  method: string;
  paidAt: string;
  reference: string | null;
  notes: string | null;
  filename: string;
  mimeType: string;
}, bytes: Uint8Array): string {
  return createHash("sha256").update(JSON.stringify({
    ...input,
    fileHash: sha256(bytes),
  })).digest("hex");
}

function asRegisteredManualPayment(row: ExistingManualPayment, hash: string): PaymentResult<RegisteredManualPayment> {
  if (row.manual_payload_hash !== hash) {
    return actionError("CONFLICT", "La llave de idempotencia ya pertenece a otro pago");
  }
  return {
    success: true,
    data: { paymentId: row.id, receiptAssetId: row.receipt_asset_id, idempotent: true },
  };
}

async function findExistingPayment(
  supabase: ReturnType<typeof createServiceRoleClient>,
  operationId: string,
  hash: string,
): Promise<PaymentResult<RegisteredManualPayment | null>> {
  const { data, error } = await supabase
    .from("project_payments")
    .select("id, receipt_asset_id, manual_payload_hash")
    .eq("manual_operation_id", operationId)
    .maybeSingle();
  if (error) return actionError("DB_ERROR", error.message);
  if (!data) return { success: true, data: null };
  return asRegisteredManualPayment(data as ExistingManualPayment, hash);
}

/**
 * Record an already verified manual payment with its mandatory private
 * receipt. The database RPC atomically creates metadata, payment and audit
 * activity; Storage is compensated if that transaction does not commit.
 */
export async function registerManualPayment(formData: FormData): Promise<PaymentResult<RegisteredManualPayment>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return actionError("UNAUTHORIZED", gate.error);

  const fileEntry = formData.get("receipt");
  if (!fileEntry || typeof fileEntry === "string" || !("arrayBuffer" in fileEntry)) {
    return actionError("VALIDATION_ERROR", "El comprobante es obligatorio");
  }

  const parsed = RegisterManualPaymentSchema.safeParse({
    projectId: formData.get("projectId"),
    operationId: formData.get("operationId"),
    amount: formData.get("amount"),
    paymentType: formData.get("paymentType"),
    method: formData.get("method"),
    paidAt: formData.get("paidAt"),
    reference: formData.get("reference") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) return actionError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Pago inválido");

  const file = fileEntry as File;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const receipt = validatePaymentReceipt(file, bytes);
  if (!receipt.valid) return actionError("VALIDATION_ERROR", receipt.reason);

  const input = parsed.data;
  const hash = payloadHash({
    ...input,
    filename: file.name,
    mimeType: receipt.mimeType,
  }, bytes);
  const storagePath = paymentReceiptPath(input.projectId, input.operationId, receipt.extension);

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return actionError("CONFIGURATION_ERROR", "Configuration error");
  }

  const existing = await findExistingPayment(supabase, input.operationId, hash);
  if (!existing.success) return existing;
  if (existing.data) return { success: true, data: existing.data };

  const bucket = supabase.storage.from(PROJECT_ASSETS_BUCKET);
  const { error: uploadError } = await bucket.upload(storagePath, bytes, {
    contentType: receipt.mimeType,
    upsert: false,
  });
  if (uploadError) {
    // A prior request may have committed after this retry started. Check the
    // operation again, rather than treating an existing object as success.
    const replay = await findExistingPayment(supabase, input.operationId, hash);
    if (replay.success && replay.data) return { success: true, data: replay.data };
    if (!replay.success) return replay;
    return actionError("STORAGE_ERROR", uploadError.message);
  }

  const { data, error: rpcError } = await supabase
    .rpc("register_manual_project_payment", {
      p_project_id: input.projectId,
      p_operation_id: input.operationId,
      p_payload_hash: hash,
      p_storage_path: storagePath,
      p_filename: file.name,
      p_mime_type: receipt.mimeType,
      p_byte_size: file.size,
      p_amount: input.amount,
      p_payment_type: input.paymentType,
      p_method: input.method,
      p_paid_at: input.paidAt,
      p_reference: input.reference,
      p_notes: input.notes,
      p_actor_user_id: gate.data.user_id,
    })
    .single();

  if (rpcError || !data) {
    // Storage cannot join the SQL transaction; this object only belongs to
    // this fresh upload and must be removed when the transaction did not win.
    await bucket.remove([storagePath]);
    const message = rpcError?.message ?? "No se pudo registrar el pago";
    return actionError(message.toLowerCase().includes("idempotency conflict") ? "CONFLICT" : "DB_ERROR", message);
  }

  const row = data as { payment_id: string; receipt_asset_id: string; was_existing: boolean };
  revalidatePath("/admin/projects");
  revalidatePath(`/admin/projects/${input.projectId}`);
  return {
    success: true,
    data: {
      paymentId: row.payment_id,
      receiptAssetId: row.receipt_asset_id,
      idempotent: row.was_existing,
    },
  };
}
