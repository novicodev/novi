import { afterEach, describe, expect, it, vi } from "vitest";

const { requireAdminGate, createServiceRoleClient } = vi.hoisted(() => ({
  requireAdminGate: vi.fn(),
  createServiceRoleClient: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient }));

const projectId = "11111111-1111-4111-8111-111111111111";
const secondProjectId = "22222222-2222-4222-8222-222222222222";

function payment(overrides: Record<string, unknown> = {}) {
  return {
    id: "33333333-3333-4333-8333-333333333333",
    project_id: projectId,
    amount: "50000",
    payment_type: "deposit",
    method: "nequi",
    status: "confirmed",
    paid_at: "2026-09-08T10:00:00.000Z",
    reference: null,
    notes: null,
    source: "manual",
    receipt_asset_id: "55555555-5555-4555-8555-555555555555",
    receipt_purpose: "payment_receipt",
    created_by_user_id: "66666666-6666-4666-8666-666666666666",
    revision: 0,
    created_at: "2026-09-08T09:00:00.000Z",
    ...overrides,
  };
}

function mockDatabase({ projects, payments }: { projects: unknown[]; payments: unknown[] }) {
  const projectIn = vi.fn().mockResolvedValue({ data: projects, error: null });
  const projectSelect = vi.fn().mockReturnValue({ in: projectIn, eq: () => ({ maybeSingle: async () => ({ data: projects[0] ?? null, error: null }) }) });
  const firstOrder = vi.fn();
  const secondOrder = vi.fn().mockResolvedValue({ data: payments, error: null });
  firstOrder.mockReturnValue({ order: secondOrder });
  const paymentsIn = vi.fn().mockReturnValue({ order: firstOrder });
  const paymentsSelect = vi.fn().mockReturnValue({ in: paymentsIn });
  const from = vi.fn((table: string) => table === "projects" ? { select: projectSelect } : { select: paymentsSelect });
  createServiceRoleClient.mockReturnValue({ from });
  return { from, projectIn, paymentsIn, firstOrder, secondOrder };
}

afterEach(() => vi.clearAllMocks());

describe("payment queries", () => {
  it("fails closed before creating a service client", async () => {
    requireAdminGate.mockResolvedValue({ authorized: false, error: "Admin authorization required", code: "UNAUTHORIZED" });
    const { getProjectPaymentSummary } = await import("./queries");

    await expect(getProjectPaymentSummary(projectId)).resolves.toMatchObject({ success: false, code: "UNAUTHORIZED" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("rejects malformed project ids before data access", async () => {
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin" } });
    const { getProjectPaymentSummary } = await import("./queries");

    await expect(getProjectPaymentSummary("not-a-uuid")).resolves.toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("returns a calculated summary and orders payment history stably", async () => {
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin" } });
    const database = mockDatabase({
      projects: [{ id: projectId, orders: { total: "100000", currency: "COP" } }],
      payments: [payment()],
    });
    const { getProjectPaymentSummary } = await import("./queries");

    await expect(getProjectPaymentSummary(projectId)).resolves.toMatchObject({
      success: true,
      data: { paymentStatus: "partial", total: 100000, paidAmount: 50000, balance: 50000 },
    });
    expect(database.firstOrder).toHaveBeenCalledWith("paid_at", { ascending: false });
    expect(database.secondOrder).toHaveBeenCalledWith("created_at", { ascending: false });
  });

  it("never reports payments for a project that does not exist or has no price evidence", async () => {
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin" } });
    const { getProjectPayments, getProjectPaymentSummary } = await import("./queries");
    mockDatabase({ projects: [], payments: [payment()] });
    await expect(getProjectPayments(projectId)).resolves.toMatchObject({ success: false, code: "NOT_FOUND" });
    mockDatabase({ projects: [{ id: projectId, orders: null }], payments: [payment()] });
    await expect(getProjectPaymentSummary(projectId)).resolves.toMatchObject({ success: false, code: "DB_ERROR" });
  });

  it("loads summaries for multiple projects with one bounded payment query", async () => {
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin" } });
    const database = mockDatabase({
      projects: [
        { id: projectId, orders: { total: "100000", currency: "COP" } },
        { id: secondProjectId, orders: { total: null, currency: "COP" } },
      ],
      payments: [payment(), payment({ id: "44444444-4444-4444-8444-444444444444", project_id: secondProjectId, amount: "25000" })],
    });
    const { getProjectPaymentSummaries } = await import("./queries");

    const result = await getProjectPaymentSummaries([projectId, secondProjectId]);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.get(projectId)).toMatchObject({ paymentStatus: "partial", paidAmount: 50000 });
    expect(result.data.get(secondProjectId)).toMatchObject({ paymentStatus: "unpriced", paidAmount: 25000, overpayment: 25000 });
    expect(database.projectIn).toHaveBeenCalledTimes(1);
    expect(database.paymentsIn).toHaveBeenCalledTimes(1);
    expect(database.paymentsIn).toHaveBeenCalledWith("project_id", [projectId, secondProjectId]);
  });
});

describe("isolated dashboard financial summaries", () => {
  async function run(projects: unknown[], payments: unknown[], count = payments.length, error: unknown = null) {
    requireAdminGate.mockResolvedValue({ authorized: true });
    createServiceRoleClient.mockReturnValue({ from: (table: string) => ({ select: () => ({ in: async () => table === "projects"
      ? { data: projects, count: projects.length, error: null }
      : { data: payments, count, error } }) }) });
    return (await import("./queries")).getDashboardPaymentSummaries([projectId, secondProjectId]);
  }
  it("keeps valid summaries when a historical project has no order", async () => {
    const result = await run([{ id: projectId, orders: { total: 100000, currency: "COP" } }, { id: secondProjectId, orders: null }], [payment({ amount: 20000 })]);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.get(projectId)).toMatchObject({ success: true, data: { paidAmount: 20000 } });
    expect(result.data.get(secondProjectId)).toMatchObject({ success: false });
  });
  it("isolates invalid payment evidence to its owner", async () => {
    const result = await run([projectId, secondProjectId].map((id) => ({ id, orders: { total: 100000, currency: "COP" } })), [payment(), payment({ project_id: secondProjectId, amount: "NaN" })]);
    if (!result.success) throw new Error(result.error);
    expect(result.data.get(projectId)?.success).toBe(true);
    expect(result.data.get(secondProjectId)?.success).toBe(false);
  });
  it("never turns failed or truncated payment reads into zero", async () => {
    const projects = [projectId, secondProjectId].map((id) => ({ id, orders: { total: 100000, currency: "COP" } }));
    expect((await run(projects, [], 1)).success).toBe(false);
    expect((await run(projects, [], 0, { message: "offline" })).success).toBe(false);
  });
});
