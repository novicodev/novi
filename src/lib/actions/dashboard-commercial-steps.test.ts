import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDashboardCommercialSteps } from "./dashboard-commercial-steps";

const mocks = vi.hoisted(() => ({ gate: vi.fn(), service: vi.fn(), summaries: vi.fn() }));
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate: mocks.gate }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: mocks.service }));
vi.mock("@/lib/payments/queries", () => ({ getDashboardPaymentSummaries: mocks.summaries }));
const id = "11111111-1111-4111-8111-111111111111";
const row = { id, order_id: "order", customer_id: "client", orders: {
  id: "order", customer_id: "client", total: 100000, deposit_amount: 50000, confirmed_addons: [],
  currency: "COP", status: "draft", onboarding_payment_exception_reason: null,
}, service_requests: [{ status: "converted" }], project_onboarding_access: null };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.gate.mockResolvedValue({ authorized: true });
  mocks.summaries.mockResolvedValue({ success: true, data: new Map([[id, { success: true, data: { paidAmount: 20000 } }]]) });
});

function client(data: unknown = [row], error: unknown = null, ready: unknown = false, rpcError: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data: ready, error: rpcError });
  const read = vi.fn().mockResolvedValue({ data, error });
  mocks.service.mockReturnValue({ from: vi.fn(() => ({ select: vi.fn(() => ({ in: read })) })), rpc });
  return { read, rpc };
}

describe("admin dashboard commercial reads", () => {
  it("preserves valid shortfall and activation beside a failed project", async () => {
    const b = "22222222-2222-4222-8222-222222222222";
    const c = "33333333-3333-4333-8333-333333333333";
    const { rpc } = client([row, { ...row, id: b, orders: null }, { ...row, id: c }]);
    rpc.mockImplementation(async (_name, args) => ({ data: args.p_project_id === c, error: null }));
    mocks.summaries.mockResolvedValue({ success: true, data: new Map([
      [id, { success: true, data: { paidAmount: 20000 } }],
      [b, { success: false }], [c, { success: true, data: { paidAmount: 50000 } }],
    ]) });
    const result = await getDashboardCommercialSteps([id, b, c]);
    if (!result.success) throw new Error(result.error);
    expect(result.data[id].reason).toContain("30.000");
    expect(result.data[b].reason).toContain("información comercial incompleta");
    expect(result.data[c].reason).toBe("Formulario pendiente de habilitar");
  });
  it("rejects unauthorized callers before privileged clients or financial reads", async () => {
    mocks.gate.mockResolvedValue({ authorized: false });
    expect((await getDashboardCommercialSteps([id])).success).toBe(false);
    expect(mocks.service).not.toHaveBeenCalled();
    expect(mocks.summaries).not.toHaveBeenCalled();
  });
  it("validates bounded unique UUIDs before reading", async () => {
    for (const ids of [[], ["invalid"], [id, id], Array(501).fill(id)]) {
      expect((await getDashboardCommercialSteps(ids)).success).toBe(false);
    }
    expect(mocks.service).not.toHaveBeenCalled();
  });
  it("reuses confirmed payment summaries and the current readiness predicate", async () => {
    const { rpc } = client();
    const result = await getDashboardCommercialSteps([id]);
    expect(result).toMatchObject({ success: true, data: { [id]: { destination: "pagos", reason: expect.stringContaining("30.000") } } });
    expect(rpc).toHaveBeenCalledWith("onboarding_commercial_ready", { p_project_id: id });
    expect(mocks.summaries).toHaveBeenCalledWith([id]);
  });
  it.each(["rows", "payments", "predicate", "transport"])("keeps %s failures distinguishable from an empty queue", async (failure) => {
    client([row], failure === "rows" ? {} : null, true, failure === "predicate" ? {} : null);
    if (failure === "payments") mocks.summaries.mockResolvedValue({ success: false });
    if (failure === "transport") mocks.service.mockImplementation(() => { throw new Error("Offline"); });
    const result = await getDashboardCommercialSteps([id]);
    if (result.success) expect(result.data[id].reason).toContain("Por confirmar");
    else expect(result.error).toContain("No disponible");
  });
  it("does not turn a missing project or access lookup into a no-pending success", async () => {
    client([]);
    expect(await getDashboardCommercialSteps([id])).toMatchObject({ success: true, data: { [id]: { reason: expect.stringContaining("Por confirmar") } }, warnings: [expect.stringContaining("parcial")] });
  });
});
