import { afterEach, describe, expect, it, vi } from "vitest";

const { requireAdminGate, createServiceRoleClient, revalidatePath } = vi.hoisted(() => ({
  requireAdminGate: vi.fn(),
  createServiceRoleClient: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient }));
vi.mock("next/cache", () => ({ revalidatePath }));

import { scheduleCapiPurchase } from "@/lib/analytics/capi-immediate";
const projectId = "11111111-1111-4111-8111-111111111111";
const operationId = "22222222-2222-4222-8222-222222222222";

function form(overrides: Partial<Record<string, string | File>> = {}): FormData {
  const receipt = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "receipt.png", { type: "image/png" });
  const values: Record<string, string | File> = {
    projectId,
    operationId,
    amount: "50000",
    paymentType: "deposit",
    method: "nequi",
    paidAt: "2026-09-09T10:00:00.000Z",
    receipt,
    ...overrides,
  };
  const result = new FormData();
  Object.entries(values).forEach(([key, value]) => result.set(key, value));
  return result;
}

function setup({ existing, uploadError, rpcError }: { existing?: unknown; uploadError?: unknown; rpcError?: unknown } = {}) {
  const maybeSingle = vi.fn().mockResolvedValue({ data: existing ?? null, error: null });
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  const upload = vi.fn().mockResolvedValue({ error: uploadError ?? null });
  const remove = vi.fn().mockResolvedValue({ error: null });
  const rpcSingle = vi.fn().mockResolvedValue({ data: rpcError ? null : { payment_id: "payment-1", receipt_asset_id: "asset-1", was_existing: false }, error: rpcError ?? null });
  const rpc = vi.fn().mockReturnValue({ single: rpcSingle });
  createServiceRoleClient.mockReturnValue({ from, rpc, storage: { from: vi.fn().mockReturnValue({ upload, remove }) } });
  return { upload, remove, rpc, maybeSingle };
}

afterEach(() => vi.clearAllMocks());

describe("registerManualPayment", () => {
  it("fails closed before creating a service client", async () => {
    requireAdminGate.mockResolvedValue({ authorized: false, error: "Admin authorization required" });
    const { registerManualPayment } = await import("./manual-payments");
    const result = await registerManualPayment(form());
    expect(result).toMatchObject({ success: false, code: "UNAUTHORIZED" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
    expect(scheduleCapiPurchase).not.toHaveBeenCalled();
  });

  it("uploads, registers atomically, and revalidates only admin routes", async () => {
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin-1" } });
    const mocks = setup();
    const { registerManualPayment } = await import("./manual-payments");
    const result = await registerManualPayment(form());
    expect(result).toEqual({ success: true, data: { paymentId: "payment-1", receiptAssetId: "asset-1", idempotent: false } });
    expect(mocks.upload).toHaveBeenCalledWith(`${projectId}/payment-receipts/${operationId}.png`, expect.any(Uint8Array), { contentType: "image/png", upsert: false });
    expect(mocks.rpc).toHaveBeenCalledWith("register_manual_project_payment", expect.objectContaining({ p_project_id: projectId, p_actor_user_id: "admin-1", p_mime_type: "image/png" }));
    expect(scheduleCapiPurchase).toHaveBeenCalledWith(projectId);
    expect(revalidatePath).toHaveBeenCalledWith("/admin/projects");
    expect(revalidatePath).toHaveBeenCalledWith(`/admin/projects/${projectId}`);
  });

  it("compensates the uploaded object when the database transaction fails", async () => {
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin-1" } });
    const mocks = setup({ rpcError: { message: "database failed" } });
    const { registerManualPayment } = await import("./manual-payments");
    const result = await registerManualPayment(form());
    expect(result).toMatchObject({ success: false, code: "DB_ERROR" });
    expect(scheduleCapiPurchase).not.toHaveBeenCalled();
    expect(mocks.remove).toHaveBeenCalledWith([`${projectId}/payment-receipts/${operationId}.png`]);
  });

  it("returns the existing payment only when the idempotency payload matches", async () => {
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin-1" } });
    const mocks = setup({ existing: { id: "payment-old", receipt_asset_id: "asset-old", manual_payload_hash: "wrong" } });
    const { registerManualPayment } = await import("./manual-payments");
    const result = await registerManualPayment(form());
    expect(result).toMatchObject({ success: false, code: "CONFLICT" });
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("sends only allowed correction fields plus the revision guard to the atomic RPC", async () => {
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin-1" } });
    const mocks = setup();
    mocks.rpc.mockReturnValue({ single: vi.fn().mockResolvedValue({ data: { payment_id: "payment-1", revision: 2, old_receipt_asset_id: null, old_storage_path: null }, error: null }) });
    const correction = form({
      paymentId: "33333333-3333-4333-8333-333333333333",
      expectedRevision: "1",
      status: "refunded",
      correctionReason: "El pago fue devuelto por transferencia externa.",
    });
    correction.delete("operationId");
    correction.delete("receipt");
    const { updateManualPayment } = await import("./manual-payments");
    const result = await updateManualPayment(correction);
    expect(result).toEqual({ success: true, data: { paymentId: "payment-1", revision: 2, cleanupWarning: null } });
    expect(mocks.rpc).toHaveBeenCalledWith("update_manual_project_payment", expect.objectContaining({
      p_expected_revision: 1,
      p_status: "refunded",
      p_actor_user_id: "admin-1",
      p_new_storage_path: null,
    }));
  });
});

vi.mock("@/lib/analytics/capi-immediate", () => ({ scheduleCapiPurchase: vi.fn() }));
