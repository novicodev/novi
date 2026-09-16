import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { PAYMENT_RECEIPT_MIME } from "@/lib/storage/payment-receipts";
import { PROJECT_ASSETS_BUCKET } from "@/lib/storage/project-assets";

const SIGNED_URL_TTL_SECONDS = 60;
const RouteIdSchema = z.uuid();

const PaymentReceiptRowSchema = z.object({
  id: z.uuid(),
  project_id: z.uuid(),
  receipt_asset_id: z.uuid().nullable(),
  receipt_purpose: z.literal("payment_receipt"),
});

const ReceiptAssetRowSchema = z.object({
  storage_path: z.string().min(1),
  filename: z.string().min(1).max(255),
  mime_type: z.string(),
  project_id: z.uuid(),
  purpose: z.literal("payment_receipt"),
});

function notFoundResponse(): NextResponse {
  return NextResponse.json(
    { error: "Comprobante no encontrado" },
    { status: 404, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Resolve a private receipt only after checking the admin session and the
 * payment/asset/project triple. The initial workspace never receives the
 * storage path or a signed URL; this endpoint creates one on demand.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; paymentId: string }> },
) {
  const gate = await requireAdminGate();
  if (!gate.authorized) return notFoundResponse();

  const route = await params;
  if (!RouteIdSchema.safeParse(route.id).success || !RouteIdSchema.safeParse(route.paymentId).success) {
    return notFoundResponse();
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return notFoundResponse();
  }

  const { data: payment, error: paymentError } = await supabase
    .from("project_payments")
    .select("id, project_id, receipt_asset_id, receipt_purpose")
    .eq("id", route.paymentId)
    .eq("project_id", route.id)
    .maybeSingle();

  const parsedPayment = PaymentReceiptRowSchema.safeParse(payment);
  if (
    paymentError ||
    !parsedPayment.success ||
    parsedPayment.data.project_id !== route.id ||
    !parsedPayment.data.receipt_asset_id
  ) {
    return notFoundResponse();
  }

  const { data: asset, error: assetError } = await supabase
    .from("project_assets")
    .select("storage_path, filename, mime_type, project_id, purpose")
    .eq("id", parsedPayment.data.receipt_asset_id)
    .eq("project_id", route.id)
    .eq("purpose", "payment_receipt")
    .maybeSingle();

  const parsedAsset = ReceiptAssetRowSchema.safeParse(asset);
  if (assetError || !parsedAsset.success || parsedAsset.data.project_id !== parsedPayment.data.project_id) {
    return notFoundResponse();
  }

  const receipt = parsedAsset.data;
  if (!PAYMENT_RECEIPT_MIME.includes(receipt.mime_type as (typeof PAYMENT_RECEIPT_MIME)[number])) {
    return notFoundResponse();
  }

  let signed: { signedUrl: string } | null = null;
  let signedUrlError: unknown = null;
  try {
    const result = await supabase.storage
      .from(PROJECT_ASSETS_BUCKET)
      .createSignedUrl(receipt.storage_path, SIGNED_URL_TTL_SECONDS, {
        download: receipt.mime_type === "application/pdf" ? receipt.filename : false,
      });
    signed = result.data;
    signedUrlError = result.error;
  } catch {
    return notFoundResponse();
  }

  if (signedUrlError || !signed?.signedUrl) return notFoundResponse();

  const response = NextResponse.redirect(signed.signedUrl, { status: 302 });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
