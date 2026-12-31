import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const { gate, sync, tables, rpc, client } = vi.hoisted(() => ({ gate: vi.fn(), sync: vi.fn(), rpc: vi.fn(), client: vi.fn(),
  tables: {} as Record<string, unknown> }));
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate: gate }));
vi.mock("@/lib/payments/wompi/sync", () => ({ syncWompiTransaction: sync }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: client }));
import { paymentLinkHash, paymentLinkToken } from "@/lib/payments/paymentLink";
import { checkWompiTransaction, getWompiPanel, issuePaymentLink, markGatewayPaymentRefunded } from "./payment-links";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const PAYMENT = "22222222-2222-4222-8222-222222222222";
beforeEach(() => {
  for (const [name, value] of Object.entries({ WOMPI_ENABLED: "true", NEXT_PUBLIC_SITE_URL: "https://novi.test", WOMPI_PUBLIC_KEY: "pub_test_a", WOMPI_PRIVATE_KEY: "prv_test_b",
    WOMPI_INTEGRITY_SECRET: "test_integrity_c", WOMPI_EVENTS_SECRET: "test_events_d", SERVICE_REQUEST_HMAC_SECRET: "unit-secret" })) vi.stubEnv(name, value);
  gate.mockResolvedValue({ authorized: true, data: { user_id: "admin" } });
  tables.project_payment_links = null; tables.project_payment_attempts = [];
  client.mockReturnValue({ rpc, from: (table: string) => {
    const query: Record<string, unknown> = { maybeSingle: async () => ({ data: tables[table], error: null }), limit: async () => ({ data: tables[table], error: null }) };
    for (const name of ["select", "eq", "order"]) query[name] = () => query;
    return query;
  } });
  rpc.mockImplementation((name: string) => name === "project_payment_due"
    ? { maybeSingle: async () => ({ data: { payable: true, amount: "79900" }, error: null }) } : Promise.resolve({ data: 1, error: null }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe("the administrator's Wompi panel", () => {
  it("is closed without an administrator, and reads nothing while Wompi is off", async () => {
    gate.mockResolvedValueOnce({ authorized: false, error: "no" });
    expect(await getWompiPanel(PROJECT)).toMatchObject({ success: false, code: "UNAUTHORIZED" });
    vi.stubEnv("WOMPI_ENABLED", "");
    expect(await getWompiPanel(PROJECT)).toEqual({ success: true, data: null });
    expect(client).not.toHaveBeenCalled();
  });
  it("shows the same link each time, and not one that this server cannot rebuild", async () => {
    tables.project_payment_links = { version: 3, token_hash: paymentLinkHash(PROJECT, 3) };
    const panel = await getWompiPanel(PROJECT);
    expect(panel).toMatchObject({ success: true, data: { test: true, version: 3, payable: true, due: 79_900, url: `https://novi.test/start/${paymentLinkToken(PROJECT, 3)}/pago` } });
    vi.stubEnv("SERVICE_REQUEST_HMAC_SECRET", "rotated");
    expect(await getWompiPanel(PROJECT)).toMatchObject({ data: { version: 3, url: null } });
  });
  it("gives every project and version its own token", () => {
    const tokens = [paymentLinkToken(PROJECT, 1), paymentLinkToken(PROJECT, 2), paymentLinkToken(PAYMENT, 1)];
    expect(new Set(tokens).size).toBe(3);
    for (const token of tokens) expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
  it("sends only the hash of the next version, as the signed-in administrator", async () => {
    expect(await issuePaymentLink({ projectId: PROJECT, expectedVersion: 0 })).toEqual({ success: true, data: { version: 1 } });
    expect(rpc).toHaveBeenCalledWith("issue_payment_link", { p_project_id: PROJECT, p_expected_version: 0, p_token_hash: paymentLinkHash(PROJECT, 1), p_actor_user_id: "admin" });
    rpc.mockResolvedValueOnce({ data: null, error: { message: "Payment link changed" } });
    expect(await issuePaymentLink({ projectId: PROJECT, expectedVersion: 0 })).toMatchObject({ code: "CONFLICT" });
    rpc.mockResolvedValueOnce({ data: null, error: { message: "Order not payable" } });
    expect(await issuePaymentLink({ projectId: PROJECT, expectedVersion: 0 })).toMatchObject({ code: "VALIDATION_ERROR" });
  });
  it("checks a transaction only against its own order", async () => {
    sync.mockResolvedValueOnce({ ok: true, outcome: "recorded", projectId: PROJECT });
    expect(await checkWompiTransaction({ projectId: PROJECT, transactionId: " 1234-5678 " })).toEqual({ success: true, data: { message: "Pago registrado." } });
    expect(sync).toHaveBeenCalledWith(expect.anything(), expect.anything(), "1234-5678", { projectId: PROJECT });
    sync.mockResolvedValueOnce({ ok: false, reason: "other_project" });
    expect(await checkWompiTransaction({ projectId: PROJECT, transactionId: "1234-5678" })).toMatchObject({ code: "NOT_FOUND", error: "Esa transacción no es de este pedido." });
    expect(await checkWompiTransaction({ projectId: PROJECT, transactionId: "../x" })).toMatchObject({ code: "VALIDATION_ERROR" });
  });
  it("marks a refund with its reason, also after Wompi is turned off", async () => {
    vi.stubEnv("WOMPI_ENABLED", "false");
    const input = { projectId: PROJECT, paymentId: PAYMENT, expectedRevision: 0, reason: "El cliente canceló." };
    expect(await markGatewayPaymentRefunded({ ...input, reason: "corto" })).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(await markGatewayPaymentRefunded(input)).toEqual({ success: true, data: null });
    rpc.mockResolvedValueOnce({ error: { message: "Payment changed" } });
    expect(await markGatewayPaymentRefunded(input)).toMatchObject({ code: "CONFLICT" });
  });
});
