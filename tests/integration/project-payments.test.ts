import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, anonClient, plainUserClient, randomUuid, serviceClient } from "./helpers";

const paymentTypes = ["deposit", "balance", "full", "addon", "other"] as const;
const methods = ["nequi", "daviplata", "bancolombia", "cash", "other", "pse", "card"] as const;
const statuses = ["pending", "confirmed", "rejected", "refunded"] as const;

describe("project_payments constraints and RLS", () => {
  let service: SupabaseClient;
  let projectId: string;
  let otherProjectId: string;
  let projectStatus: string;
  let adminUserId: string;
  const paymentIds: string[] = [];
  const assetIds: string[] = [];

  const gatewayPayment = (overrides: Record<string, unknown> = {}) => ({
    project_id: projectId, amount: 10_000, payment_type: "other", method: "other", status: "pending",
    source: "gateway", provider: "test-gateway", external_id: crypto.randomUUID(), ...overrides,
  });

  async function createReceipt(project = projectId, purpose = "payment_receipt"): Promise<string> {
    const { data, error } = await service.from("project_assets").insert({
      project_id: project, storage_path: `${project}/receipts/${crypto.randomUUID()}.jpg`, filename: "receipt.jpg",
      mime_type: "image/jpeg", byte_size: 1, purpose,
    }).select("id").single();
    expect(error).toBeNull();
    assetIds.push(data!.id);
    return data!.id;
  }

  async function insertPayment(values: Record<string, unknown>): Promise<{ id: string }> {
    const { data, error } = await service.from("project_payments").insert(values).select("id").single();
    expect(error).toBeNull();
    paymentIds.push(data!.id);
    return data!;
  }

  beforeAll(async () => {
    service = serviceClient();
    const { data: users, error: usersError } = await service.auth.admin.listUsers();
    expect(usersError).toBeNull();
    adminUserId = users!.users[0]!.id;
    const { data: projects, error: projectsError } = await service.from("projects").select("id, status").limit(2);
    expect(projectsError).toBeNull();
    expect(projects).toHaveLength(2);
    projectId = projects![0]!.id;
    otherProjectId = projects![1]!.id;
    projectStatus = projects![0]!.status;
  });

  afterAll(async () => {
    if (paymentIds.length) await service.from("project_payments").delete().in("id", paymentIds);
    if (assetIds.length) await service.from("project_assets").delete().in("id", assetIds);
  });

  it("accepts every payment type, method, and status allowed by the enum checks", async () => {
    for (const payment_type of paymentTypes) await insertPayment(gatewayPayment({ payment_type }));
    for (const method of methods) await insertPayment(gatewayPayment({ method }));
    for (const status of statuses) {
      await insertPayment(gatewayPayment({ status, paid_at: status === "confirmed" || status === "refunded" ? new Date().toISOString() : null }));
    }
  });

  it("enforces amount precision, positive values, revisions, and all enum checks", async () => {
    const decimal = await service.from("project_payments").insert(gatewayPayment({ amount: 1.5 })).select("id, amount").single();
    expect(decimal.error).toBeNull();
    paymentIds.push(decimal.data!.id);
    expect(Number(decimal.data!.amount)).toBe(2);
    for (const values of [{ amount: 0 }, { amount: -1 }, { revision: -1 }, { payment_type: "invalid" }, { method: "invalid" }, { status: "invalid" }, { source: "invalid" }]) {
      expect((await service.from("project_payments").insert(gatewayPayment(values))).error?.code).toBe("23514");
    }
  });

  it("enforces source and status contracts", async () => {
    for (const receipt_asset_id of [await createReceipt(), await createReceipt()]) {
      await insertPayment({ project_id: projectId, amount: 10_000, payment_type: "deposit", method: "nequi", status: "confirmed", source: "manual", receipt_asset_id, paid_at: new Date().toISOString(), created_by_user_id: adminUserId });
    }
    for (const values of [
      { source: "manual", status: "pending" },
      { source: "manual", status: "confirmed", receipt_asset_id: await createReceipt(), paid_at: new Date().toISOString(), created_by_user_id: adminUserId, provider: "forbidden" },
      { source: "gateway", provider: null }, { source: "gateway", external_id: null },
      { status: "confirmed", paid_at: null }, { status: "refunded", paid_at: null },
    ]) expect((await service.from("project_payments").insert(gatewayPayment(values))).error?.code).toBe("23514");
  });

  it("requires a receipt from the same project and permits it only once", async () => {
    const [ownReceiptId, otherReceiptId, wrongPurposeAssetId] = [await createReceipt(), await createReceipt(otherProjectId), await createReceipt(projectId, "reference")];
    const manualValues = { project_id: projectId, amount: 1, payment_type: "other", method: "cash", status: "confirmed", source: "manual", paid_at: new Date().toISOString(), created_by_user_id: adminUserId };
    await insertPayment({ ...manualValues, receipt_asset_id: ownReceiptId });
    for (const [receipt_asset_id, code] of [[ownReceiptId, "23505"], [otherReceiptId, "23503"], [wrongPurposeAssetId, "23503"], [randomUuid(), "23503"]]) {
      expect((await service.from("project_payments").insert({ ...manualValues, receipt_asset_id })).error?.code).toBe(code);
    }
  });

  it("enforces project and gateway foreign-key/idempotency boundaries", async () => {
    expect((await service.from("project_payments").insert(gatewayPayment({ project_id: randomUuid() }))).error?.code).toBe("23503");
    const externalId = crypto.randomUUID();
    await insertPayment(gatewayPayment({ provider: "gateway-idempotency", external_id: externalId }));
    expect((await service.from("project_payments").insert(gatewayPayment({ provider: "gateway-idempotency", external_id: externalId }))).error?.code).toBe("23505");
  });

  it("denies anon and non-admin users while allowing admin select, insert, and update but never DELETE", async () => {
    const [anon, plain, admin] = [anonClient(), await plainUserClient(), await adminClient()];
    expect((await anon.from("project_payments").select("id")).error).not.toBeNull();
    expect((await plain.from("project_payments").select("id")).data ?? []).toHaveLength(0);
    const created = await admin.from("project_payments").insert({ project_id: projectId, amount: 2, payment_type: "deposit", method: "daviplata", status: "confirmed", source: "manual", receipt_asset_id: await createReceipt(), paid_at: new Date().toISOString(), created_by_user_id: adminUserId }).select("id, reference").single();
    expect(created.error).toBeNull();
    paymentIds.push(created.data!.id);
    const updated = await admin.from("project_payments").update({ reference: "admin-update" }).eq("id", created.data!.id).select("reference").single();
    expect(updated.error).toBeNull();
    expect(updated.data?.reference).toBe("admin-update");
    expect((await admin.from("project_payments").delete().eq("id", created.data!.id)).error).not.toBeNull();
  });

  it("never changes the associated project status", async () => {
    const { data, error } = await service.from("projects").select("status").eq("id", projectId).single();
    expect(error).toBeNull();
    expect(data?.status).toBe(projectStatus);
  });
});
