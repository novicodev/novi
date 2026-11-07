// Regression for #335: synthetic fixtures against local Auth/Postgres/Storage.
// Real local Auth/Postgres/Storage. Only the Next cookies adapter is replaced.
import { afterAll, expect, it, vi } from "vitest";
import { z } from "zod";
import { serviceClient } from "./helpers";
import { syntheticNoviOrder as buildOrderSnapshot } from "../helpers/commercial-fixtures";
import { hashOnboardingToken } from "@/lib/onboarding/access";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { serviceClient } = await import("./helpers");
  return { createServiceRoleClient: serviceClient };
});
import { deleteProjectOnboardingAsset, getProjectOnboarding } from "@/lib/actions/project-onboarding";

const db = serviceClient();
let projectId: string | undefined;
let orderId: string | undefined;
let customerId: string | undefined;
let requestId: string | undefined;
let paymentId: string | undefined;
let assetId: string | undefined;
let storagePath: string | undefined;

afterAll(async () => {
  // Cleanup is limited to this run's synthetic fixture IDs.
  if (paymentId) await db.from("project_payments").delete().eq("id", paymentId);
  if (assetId) await db.from("project_assets").delete().eq("id", assetId);
  if (storagePath) await db.storage.from("project-assets").remove([storagePath]);
  if (requestId) await db.from("service_requests").delete().eq("id", requestId);
  if (projectId) {
    await db.from("project_onboarding_access").delete().eq("project_id", projectId);
    await db.from("events").delete().eq("project_id", projectId);
    await db.from("project_activity").delete().eq("project_id", projectId);
    await db.from("projects").delete().eq("id", projectId);
  }
  if (orderId) await db.from("orders").delete().eq("id", orderId);
  if (customerId) await db.from("customers").delete().eq("id", customerId);
});

it("protects a known receipt and rejects foreign, rotated and revoked access while allowing creative legacy assets", async () => {
  const token = crypto.randomUUID().replaceAll("-", "").repeat(2);
  const users = await db.auth.admin.listUsers({ perPage: 1000 });
  const actor = users.data.users.find((user) => user.app_metadata?.role === "admin");
  expect(actor).toBeDefined();
  const request = await db.from("service_requests").insert({
    public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
    idempotency_hash: hashOnboardingToken(crypto.randomUUID()),
    contact_name: "Audit synthetic", contact_channel: "email", contact_value: "audit@novi.test",
    event_type: "xv", consent_at: new Date().toISOString(), source: "integration",
    status: "qualified", catalog_design_id: "rosa-ceremonial",
  }).select("id,updated_at").single();
  expect(request.error).toBeNull(); requestId = request.data!.id;
  const conversion = await db.rpc("confirm_base_invitation_request", {
    p_request_id: requestId, p_event_name: "Audit synthetic", p_catalog_design_id: "rosa-ceremonial",
    p_actor_user_id: actor!.id, p_total: 100, p_deposit: 100, p_confirmed_addons: [],
    p_commercial_snapshot: buildOrderSnapshot({ eventName: "Audit synthetic", catalogDesignId: "rosa-ceremonial", confirmedAddonIds: [], agreedTotal: 100, adjustmentReason: "Synthetic audit fixture" }),
    p_expected_updated_at: request.data!.updated_at,
  });
  expect(conversion.error).toBeNull(); projectId = conversion.data.project_id;
  const project = await db.from("projects").select("order_id,customer_id").eq("id", projectId!).single();
  expect(project.error).toBeNull(); orderId = project.data!.order_id; customerId = project.data!.customer_id;
  const operationId = crypto.randomUUID();
  storagePath = `${projectId}/payment-receipts/${operationId}.png`;
  const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cLp8AAAAASUVORK5CYII=", "base64");
  expect((await db.storage.from("project-assets").upload(storagePath, bytes, { contentType: "image/png" })).error).toBeNull();
  const payment = await db.rpc("register_manual_project_payment", {
    p_project_id: projectId, p_operation_id: operationId, p_payload_hash: "e".repeat(64),
    p_storage_path: storagePath, p_filename: "audit.png", p_mime_type: "image/png", p_byte_size: bytes.length,
    p_amount: 100, p_payment_type: "full", p_method: "cash", p_paid_at: new Date().toISOString(),
    p_reference: "AUDIT-SYNTHETIC", p_notes: "Synthetic fixture only", p_actor_user_id: actor!.id,
  }).single();
  expect(payment.error).toBeNull();
  const registered = z.object({ payment_id: z.uuid(), receipt_asset_id: z.uuid() }).parse(payment.data);
  paymentId = registered.payment_id; assetId = registered.receipt_asset_id;
  const order = await db.from("orders").select("updated_at").eq("id", orderId!).single();
  const activated = await db.rpc("activate_paid_onboarding", {
    p_project_id: projectId, p_expected_updated_at: order.data!.updated_at,
    p_token_hash: hashOnboardingToken(token), p_actor_user_id: actor!.id, p_exception_reason: null,
  });
  expect(activated.error).toBeNull();
  const visible = await getProjectOnboarding(token);
  expect(visible.success).toBe(true);
  if (!visible.success) throw new Error(visible.code);
  expect(visible.data.assets).toEqual([]); // The UUID is not disclosed here.
  expect((await db.storage.from("project-assets").download(storagePath)).error).toBeNull();
  const result = await deleteProjectOnboardingAsset({ token, assetId });
  expect(result).toMatchObject({ success: false, code: "NOT_FOUND" });
  const retained = await db.storage.from("project-assets").download(storagePath);
  expect(retained.error).toBeNull();
  expect(Buffer.from(await retained.data!.arrayBuffer())).toEqual(bytes);
  expect((await db.from("project_assets").select("id,purpose").eq("id", assetId!).single()).data).toMatchObject({ id: assetId, purpose: "payment_receipt" });
  const original = await db.from("projects").select("package_id").eq("id", projectId!).single();
  const foreignOrder = await db.from("orders").insert({ customer_id: customerId, package_id: original.data!.package_id, total: 100 }).select("id").single();
  expect(foreignOrder.error).toBeNull();
  const foreign = await db.from("projects").insert({ slug: `synthetic-foreign-${crypto.randomUUID()}`, customer_id: customerId, order_id: foreignOrder.data!.id, package_id: original.data!.package_id, project_mode: "shared-runtime", template_id: null }).select("id").single();
  expect(foreign.error).toBeNull();
  const foreignPath = `${foreign.data!.id}/assets/synthetic.png`;
  try {
    expect((await db.storage.from("project-assets").upload(foreignPath, bytes, { contentType: "image/png" })).error).toBeNull();
    const foreignAsset = await db.from("project_assets").insert({ project_id: foreign.data!.id, storage_path: foreignPath, filename: "synthetic.png", mime_type: "image/png", byte_size: bytes.length, purpose: "reference" }).select("id").single();
    expect(foreignAsset.error).toBeNull();
    expect(await deleteProjectOnboardingAsset({ token, assetId: foreignAsset.data!.id })).toMatchObject({ success: false, code: "NOT_FOUND" });
    expect((await db.storage.from("project-assets").download(foreignPath)).error).toBeNull();
    expect((await db.from("project_assets").select("id").eq("id", foreignAsset.data!.id).single()).data?.id).toBe(foreignAsset.data!.id);
  } finally {
    await db.from("project_assets").delete().eq("project_id", foreign.data!.id);
    await db.storage.from("project-assets").remove([foreignPath]);
    await db.from("projects").delete().eq("id", foreign.data!.id);
    await db.from("orders").delete().eq("id", foreignOrder.data!.id);
  }
  for (const purpose of [null, "reference", "invitation"]) {
    const creativePath = `projects/${projectId}/assets/${crypto.randomUUID()}.png`;
    const creative = await db.from("project_assets").insert({ project_id: projectId, storage_path: creativePath, filename: "synthetic.png", mime_type: "image/png", byte_size: bytes.length, purpose, usage_consent_at: purpose === "invitation" ? new Date().toISOString() : null }).select("id").single();
    expect(creative.error).toBeNull();
    try {
      expect((await db.storage.from("project-assets").upload(creativePath, bytes, { contentType: "image/png" })).error).toBeNull();
      const rotatedToken = crypto.randomUUID().repeat(2);
      expect((await db.from("project_onboarding_access").update({ token_hash: hashOnboardingToken(rotatedToken) }).eq("project_id", projectId!)).error).toBeNull();
      expect(await deleteProjectOnboardingAsset({ token, assetId: creative.data!.id })).toMatchObject({ success: false, code: "NOT_FOUND" });
      expect((await db.storage.from("project-assets").download(creativePath)).error).toBeNull();
      expect((await db.from("project_onboarding_access").update({ status: "revoked" }).eq("project_id", projectId!)).error).toBeNull();
      expect(await deleteProjectOnboardingAsset({ token: rotatedToken, assetId: creative.data!.id })).toMatchObject({ success: false, code: "NOT_FOUND" });
      expect((await db.storage.from("project-assets").download(creativePath)).error).toBeNull();
      expect((await db.from("project_assets").select("id").eq("id", creative.data!.id).single()).data?.id).toBe(creative.data!.id);
      expect((await db.from("project_onboarding_access").update({ status: "active", token_hash: hashOnboardingToken(token) }).eq("project_id", projectId!)).error).toBeNull();
      expect(await deleteProjectOnboardingAsset({ token, assetId: creative.data!.id })).toMatchObject({ success: true });
      expect((await db.storage.from("project-assets").download(creativePath)).error).not.toBeNull();
      expect((await db.from("project_assets").select("id").eq("id", creative.data!.id).maybeSingle()).data).toBeNull();
    } finally {
      await db.from("project_assets").delete().eq("id", creative.data!.id);
      await db.storage.from("project-assets").remove([creativePath]);
    }
  }
  expect((await db.storage.from("project-assets").download(storagePath)).error).toBeNull();
  expect((await db.from("project_payments").select("receipt_asset_id").eq("id", paymentId!).single()).data?.receipt_asset_id).toBe(assetId);
});
