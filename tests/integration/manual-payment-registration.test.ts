import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { anonClient, randomUuid, serviceClient } from "./helpers";

const receiptBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const payloadHash = "a".repeat(64);

type RegistrationRow = {
  payment_id: string;
  receipt_asset_id: string;
  was_existing: boolean;
};

describe("register_manual_project_payment RPC", () => {
  let service: SupabaseClient;
  let projectId: string;
  let actorId: string;
  let operationId: string;
  let storagePath: string;
  let paymentId: string | null = null;
  let receiptId: string | null = null;

  const rpcPayload = (overrides: Record<string, unknown> = {}) => ({
    p_project_id: projectId,
    p_operation_id: operationId,
    p_payload_hash: payloadHash,
    p_storage_path: storagePath,
    p_filename: "receipt.png",
    p_mime_type: "image/png",
    p_byte_size: receiptBytes.length,
    p_amount: 50_000,
    p_payment_type: "deposit",
    p_method: "nequi",
    p_paid_at: "2026-09-09T10:00:00.000Z",
    p_reference: "TRX-106",
    p_notes: "Comprobante validado",
    p_actor_user_id: actorId,
    ...overrides,
  });

  beforeAll(async () => {
    service = serviceClient();
    const [{ data: projects, error: projectError }, { data: users, error: userError }] = await Promise.all([
      service.from("projects").select("id").limit(1),
      service.auth.admin.listUsers(),
    ]);
    expect(projectError).toBeNull();
    expect(userError).toBeNull();
    projectId = projects![0]!.id;
    actorId = users!.users[0]!.id;
    operationId = randomUuid();
    storagePath = `${projectId}/payment-receipts/${operationId}.png`;
    const { error } = await service.storage.from("project-assets")
      .upload(storagePath, receiptBytes, { contentType: "image/png", upsert: false });
    expect(error).toBeNull();
  });

  afterAll(async () => {
    if (paymentId) await service.from("project_payments").delete().eq("id", paymentId);
    if (receiptId) await service.from("project_assets").delete().eq("id", receiptId);
    if (storagePath) await service.storage.from("project-assets").remove([storagePath]);
  });

  it("is service-role-only, atomically records asset/payment/activity, and retries safely", async () => {
    const anon = anonClient();
    expect((await anon.rpc("register_manual_project_payment", rpcPayload() as never)).error).not.toBeNull();

    const first = await service.rpc("register_manual_project_payment", rpcPayload() as never).single();
    expect(first.error).toBeNull();
    const firstRow = first.data as RegistrationRow;
    expect(firstRow.was_existing).toBe(false);
    paymentId = firstRow.payment_id;
    receiptId = firstRow.receipt_asset_id;

    const [payment, asset, activity] = await Promise.all([
      service.from("project_payments").select("source, status, receipt_asset_id, created_by_user_id").eq("id", paymentId).single(),
      service.from("project_assets").select("project_id, purpose, storage_path").eq("id", receiptId).single(),
      service.from("project_activity").select("event_type, actor_user_id, metadata").eq("project_id", projectId).eq("event_type", "payment_registered").order("occurred_at", { ascending: false }).limit(1).single(),
    ]);
    expect(payment.error).toBeNull();
    expect(payment.data).toMatchObject({ source: "manual", status: "confirmed", receipt_asset_id: receiptId, created_by_user_id: actorId });
    expect(asset.error).toBeNull();
    expect(asset.data).toMatchObject({ project_id: projectId, purpose: "payment_receipt", storage_path: storagePath });
    expect(activity.error).toBeNull();
    expect(activity.data).toMatchObject({ event_type: "payment_registered", actor_user_id: actorId });

    const retry = await service.rpc("register_manual_project_payment", rpcPayload() as never).single();
    expect(retry.error).toBeNull();
    expect(retry.data as RegistrationRow).toMatchObject({ payment_id: paymentId, receipt_asset_id: receiptId, was_existing: true });
    const conflict = await service.rpc("register_manual_project_payment", rpcPayload({
      p_amount: 50_001,
      p_payload_hash: "b".repeat(64),
    }) as never);
    expect(conflict.error?.message.toLowerCase()).toContain("idempotency conflict");
  });

  it("rejects invalid transaction input without creating metadata", async () => {
    const invalidOperation = randomUuid();
    const invalidPath = `${projectId}/payment-receipts/${invalidOperation}.png`;
    const result = await service.rpc("register_manual_project_payment", rpcPayload({
      p_operation_id: invalidOperation,
      p_storage_path: invalidPath,
      p_amount: 0,
    }) as never);
    expect(result.error?.message.toLowerCase()).toContain("invalid amount");
    const { data, error } = await service.from("project_assets").select("id").eq("storage_path", invalidPath);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("corrects a manual payment atomically, increments its revision, and records a bounded audit entry", async () => {
    const result = await service.rpc("update_manual_project_payment", {
      p_project_id: projectId,
      p_payment_id: paymentId!,
      p_expected_revision: 0,
      p_amount: 50_000,
      p_payment_type: "deposit",
      p_method: "nequi",
      p_status: "refunded",
      p_paid_at: "2026-09-10T10:00:00.000Z",
      p_reference: "TRX-106-CORREGIDO",
      p_notes: "Devolución confirmada fuera de Novi",
      p_correction_reason: "La transferencia fue devuelta fuera de Novi.",
      p_actor_user_id: actorId,
      p_new_storage_path: null,
      p_new_filename: null,
      p_new_mime_type: null,
      p_new_byte_size: null,
    } as never).single();
    expect(result.error).toBeNull();
    expect(result.data).toMatchObject({ payment_id: paymentId, revision: 1, old_receipt_asset_id: null });

    const [payment, activity, stale] = await Promise.all([
      service.from("project_payments").select("status, revision, reference").eq("id", paymentId!).single(),
      service.from("project_activity").select("actor_user_id, actor_kind, event_type, metadata").eq("project_id", projectId).eq("event_type", "payment_updated").order("occurred_at", { ascending: false }).limit(1).single(),
      service.rpc("update_manual_project_payment", { p_project_id: projectId, p_payment_id: paymentId!, p_expected_revision: 0, p_amount: 50_000, p_payment_type: "deposit", p_method: "nequi", p_status: "refunded", p_paid_at: "2026-09-10T10:00:00.000Z", p_reference: null, p_notes: null, p_correction_reason: "Segundo escritor con revisión desactualizada.", p_actor_user_id: actorId } as never),
    ]);
    expect(payment.data).toMatchObject({ status: "refunded", revision: 1, reference: "TRX-106-CORREGIDO" });
    expect(activity.data).toMatchObject({ actor_user_id: actorId, actor_kind: "admin", event_type: "payment_updated" });
    expect((activity.data?.metadata as { changed_fields?: string[] }).changed_fields).toEqual(expect.arrayContaining(["status", "reference", "notes"]));
    expect(stale.error?.message.toLowerCase()).toContain("concurrently");
  });
});
