import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  adminClient,
  anonClient,
  plainUserClient,
  randomUuid,
  serviceClient,
} from "./helpers";
import { createFixtureCommercialRefs } from "./project-fixtures";

const receiptBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe("payment privacy matrix", () => {
  let service: SupabaseClient;
  let projectId: string;
  let customerId: string;
  let orderId: string;
  let paymentId: string;
  let assetId: string;
  let storagePath: string;

  beforeAll(async () => {
    service = serviceClient();
    const refs = await createFixtureCommercialRefs(service, "payment-privacy");
    customerId = refs.customerId;
    orderId = refs.orderId;
    const project = await service
      .from("projects")
      .insert({
        customer_id: customerId,
        order_id: orderId,
        package_id: refs.packageId,
        template_id: refs.templateId,
        slug: `payment-privacy-${Date.now().toString(36)}`,
        status: "draft",
      })
      .select("id")
      .single();
    expect(project.error).toBeNull();
    projectId = project.data!.id;

    const users = await service.auth.admin.listUsers();
    const actorId = users.data.users[0]!.id;
    const operationId = randomUuid();
    storagePath = `${projectId}/payment-receipts/${operationId}.png`;
    expect((await service.storage.from("project-assets").upload(storagePath, receiptBytes, {
      contentType: "image/png",
      upsert: false,
    })).error).toBeNull();

    const registered = await service.rpc("register_manual_project_payment", {
      p_project_id: projectId,
      p_operation_id: operationId,
      p_payload_hash: "c".repeat(64),
      p_storage_path: storagePath,
      p_filename: "private-receipt.png",
      p_mime_type: "image/png",
      p_byte_size: receiptBytes.length,
      p_amount: 50_000,
      p_payment_type: "deposit",
      p_method: "nequi",
      p_paid_at: "2026-09-11T12:00:00.000Z",
      p_reference: "PRIVACY-111",
      p_notes: "private payment fixture",
      p_actor_user_id: actorId,
    }).single();
    expect(registered.error).toBeNull();
    paymentId = (registered.data as { payment_id: string }).payment_id;
    assetId = (registered.data as { receipt_asset_id: string }).receipt_asset_id;
  });

  afterAll(async () => {
    if (!service) return;
    if (paymentId) await service.from("project_payments").delete().eq("id", paymentId);
    if (assetId) await service.from("project_assets").delete().eq("id", assetId);
    if (storagePath) await service.storage.from("project-assets").remove([storagePath]);
    if (projectId) await service.from("projects").delete().eq("id", projectId);
    if (orderId) await service.from("orders").delete().eq("id", orderId);
    if (customerId) await service.from("customers").delete().eq("id", customerId);
  });

  it("keeps payment rows and receipt metadata inaccessible to anonymous and non-admin users", async () => {
    const [anon, plain] = [anonClient(), await plainUserClient()];
    for (const client of [anon, plain]) {
      const payments = await client.from("project_payments").select("id, amount").eq("id", paymentId);
      const assets = await client.from("project_assets").select("id, storage_path").eq("id", assetId);
      expect(payments.error !== null || payments.data?.length === 0).toBe(true);
      expect(assets.error !== null || assets.data?.length === 0).toBe(true);
    }
  });

  it("does not grant direct Storage access to a private receipt", async () => {
    const [anon, plain] = [anonClient(), await plainUserClient()];
    for (const client of [anon, plain]) {
      const download = await client.storage.from("project-assets").download(storagePath);
      expect(download.error).not.toBeNull();
      expect(download.data).toBeNull();
    }
  });

  it("exposes both payment RPCs only to the trusted server role", async () => {
    const [anon, plain] = [anonClient(), await plainUserClient()];
    const registrationPayload = {
      p_project_id: projectId,
      p_operation_id: randomUuid(),
      p_payload_hash: "d".repeat(64),
      p_storage_path: `${projectId}/payment-receipts/${randomUuid()}.png`,
      p_filename: "denied.png",
      p_mime_type: "image/png",
      p_byte_size: receiptBytes.length,
      p_amount: 1,
      p_payment_type: "deposit",
      p_method: "nequi",
      p_paid_at: "2026-09-11T12:00:00.000Z",
      p_reference: null,
      p_notes: null,
      p_actor_user_id: randomUuid(),
    };
    for (const client of [anon, plain]) {
      expect((await client.rpc("register_manual_project_payment", registrationPayload)).error).not.toBeNull();
      expect((await client.rpc("update_manual_project_payment", {
        p_project_id: projectId,
        p_payment_id: paymentId,
        p_expected_revision: 0,
        p_amount: 50_000,
        p_payment_type: "deposit",
        p_method: "nequi",
        p_status: "confirmed",
        p_paid_at: "2026-09-11T12:00:00.000Z",
        p_reference: null,
        p_notes: null,
        p_correction_reason: "Attempted unprivileged correction",
        p_actor_user_id: randomUuid(),
      })).error).not.toBeNull();
    }
  });

  it("allows the admin role to inspect the financial records without exposing them publicly", async () => {
    const admin = await adminClient();
    const payment = await admin.from("project_payments").select("id, amount").eq("id", paymentId).single();
    const asset = await admin.from("project_assets").select("id").eq("id", assetId).single();
    expect(payment.error).toBeNull();
    expect(payment.data).toMatchObject({ id: paymentId, amount: 50_000 });
    expect(asset.error).toBeNull();
  });
});
