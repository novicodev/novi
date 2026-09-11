import { afterEach, describe, expect, it, vi } from "vitest";

const { requireAdminGate, createServiceRoleClient } = vi.hoisted(() => ({
  requireAdminGate: vi.fn(),
  createServiceRoleClient: vi.fn(),
}));

vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient }));

const projectId = "11111111-1111-4111-8111-111111111111";
const otherProjectId = "22222222-2222-4222-8222-222222222222";
const paymentId = "33333333-3333-4333-8333-333333333333";
const receiptId = "44444444-4444-4444-8444-444444444444";

function routeParams(overrides: Partial<{ id: string; paymentId: string }> = {}) {
  return { params: Promise.resolve({ id: projectId, paymentId, ...overrides }) };
}

function mockDatabase({ payment, asset, signedUrl = "https://storage.example/signed", signedUrlError = null }: {
  payment?: unknown;
  asset?: unknown;
  signedUrl?: string;
  signedUrlError?: unknown;
} = {}) {
  const paymentMaybeSingle = vi.fn().mockResolvedValue({ data: payment ?? null, error: null });
  const paymentProject = vi.fn().mockReturnValue({ maybeSingle: paymentMaybeSingle });
  const paymentIdEq = vi.fn().mockReturnValue({ eq: paymentProject });
  const paymentSelect = vi.fn().mockReturnValue({ eq: paymentIdEq });

  const assetMaybeSingle = vi.fn().mockResolvedValue({ data: asset ?? null, error: null });
  const assetPurpose = vi.fn().mockReturnValue({ maybeSingle: assetMaybeSingle });
  const assetProject = vi.fn().mockReturnValue({ eq: assetPurpose });
  const assetIdEq = vi.fn().mockReturnValue({ eq: assetProject });
  const assetSelect = vi.fn().mockReturnValue({ eq: assetIdEq });

  const createSignedUrl = vi.fn().mockResolvedValue({
    data: signedUrlError ? null : { signedUrl },
    error: signedUrlError,
  });
  const storageFrom = vi.fn().mockReturnValue({ createSignedUrl });
  const from = vi.fn((table: string) => table === "project_payments" ? { select: paymentSelect } : { select: assetSelect });
  createServiceRoleClient.mockReturnValue({ from, storage: { from: storageFrom } });
  return { paymentIdEq, assetIdEq, createSignedUrl };
}

function paymentRow(overrides: Record<string, unknown> = {}) {
  return {
    id: paymentId,
    project_id: projectId,
    receipt_asset_id: receiptId,
    receipt_purpose: "payment_receipt",
    ...overrides,
  };
}

function assetRow(overrides: Record<string, unknown> = {}) {
  return {
    storage_path: `${projectId}/payment-receipts/operation.png`,
    filename: "comprobante.png",
    mime_type: "image/png",
    project_id: projectId,
    purpose: "payment_receipt",
    ...overrides,
  };
}

afterEach(() => vi.clearAllMocks());

describe("private payment receipt route", () => {
  it("fails closed before creating a service-role client", async () => {
    requireAdminGate.mockResolvedValue({ authorized: false, error: "Admin authorization required" });
    const { GET } = await import("./route");

    const response = await GET(new Request("http://localhost"), routeParams());

    expect(response.status).toBe(404);
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("rejects malformed and cross-project route ids without storage access", async () => {
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin-1" } });
    const { GET } = await import("./route");

    const invalid = await GET(new Request("http://localhost"), routeParams({ id: "not-a-uuid" }));
    expect(invalid.status).toBe(404);
    expect(createServiceRoleClient).not.toHaveBeenCalled();

    const database = mockDatabase({ payment: paymentRow({ project_id: otherProjectId }) });
    const missing = await GET(new Request("http://localhost"), routeParams());
    expect(missing.status).toBe(404);
    expect(database.createSignedUrl).not.toHaveBeenCalled();
  });

  it("checks the asset ownership and purpose before signing", async () => {
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin-1" } });
    const database = mockDatabase({ asset: assetRow({ project_id: otherProjectId }) });
    const { GET } = await import("./route");

    const response = await GET(new Request("http://localhost"), routeParams());

    expect(response.status).toBe(404);
    expect(database.createSignedUrl).not.toHaveBeenCalled();
  });

  it("creates a 60-second image URL on demand and redirects without exposing the path", async () => {
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin-1" } });
    const database = mockDatabase({ payment: paymentRow(), asset: assetRow() });
    const { GET } = await import("./route");

    const response = await GET(new Request("http://localhost"), routeParams());

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://storage.example/signed");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(database.createSignedUrl).toHaveBeenCalledWith(`${projectId}/payment-receipts/operation.png`, 60, { download: false });
  });

  it("uses safe download disposition for PDF receipts", async () => {
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin-1" } });
    const database = mockDatabase({
      payment: paymentRow(),
      asset: assetRow({ storage_path: `${projectId}/payment-receipts/operation.pdf`, filename: "comprobante.pdf", mime_type: "application/pdf" }),
    });
    const { GET } = await import("./route");

    await GET(new Request("http://localhost"), routeParams());

    expect(database.createSignedUrl).toHaveBeenCalledWith(`${projectId}/payment-receipts/operation.pdf`, 60, { download: "comprobante.pdf" });
  });

  it("hides storage failures behind the generic not-found response", async () => {
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin-1" } });
    const database = mockDatabase({ payment: paymentRow(), asset: assetRow(), signedUrlError: new Error("storage failure") });
    const { GET } = await import("./route");

    const response = await GET(new Request("http://localhost"), routeParams());

    expect(response.status).toBe(404);
    expect(database.createSignedUrl).toHaveBeenCalledOnce();
  });
});
