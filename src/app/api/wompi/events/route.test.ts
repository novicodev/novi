import { createHash } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { sync } = vi.hoisted(() => ({ sync: vi.fn() }));
vi.mock("@/lib/payments/wompi/sync", () => ({ syncWompiTransaction: sync }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: () => ({}) }));
import { POST } from "./route";

const SECRET = "test_events_d";
function notice(over: Record<string, unknown> = {}, secret = SECRET) {
  const transaction = { id: "1234-1610641025-49201", status: "APPROVED", amount_in_cents: 5_990_000 };
  const timestamp = 1_798_000_000;
  const checksum = createHash("sha256").update(`${transaction.id}${transaction.status}${transaction.amount_in_cents}${timestamp}${secret}`).digest("hex");
  return JSON.stringify({ event: "transaction.updated", data: { transaction }, timestamp, sent_at: "2026-12-30T00:00:00Z", environment: "test",
    signature: { properties: ["transaction.id", "transaction.status", "transaction.amount_in_cents"], checksum }, ...over });
}
const post = async (body: string) => (await POST(new Request("https://novi.test/api/wompi/events", { method: "POST", body }))).status;

beforeEach(() => {
  for (const [name, value] of Object.entries({ WOMPI_ENABLED: "true", NEXT_PUBLIC_SITE_URL: "https://novi.test", WOMPI_PUBLIC_KEY: "pub_test_a",
    WOMPI_PRIVATE_KEY: "prv_test_b", WOMPI_INTEGRITY_SECRET: "test_integrity_c", WOMPI_EVENTS_SECRET: SECRET })) vi.stubEnv(name, value);
  sync.mockResolvedValue({ ok: true, outcome: "recorded", projectId: null });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

it("does not exist while Wompi is off", async () => {
  vi.stubEnv("WOMPI_ENABLED", "false");
  expect(await post(notice())).toBe(404);
  expect(sync).not.toHaveBeenCalled();
});
it("rejects forged, malformed and oversized notices before asking anything", async () => {
  expect(await post(notice({}, "guess"))).toBe(401);
  expect(await post("not json")).toBe(400);
  expect(await post("{}")).toBe(400);
  expect(await post(notice({ filler: "x".repeat(70_000) }))).toBe(413);
  expect(sync).not.toHaveBeenCalled();
});
it("asks Wompi about the signed transaction and passes on only its id", async () => {
  expect(await post(notice())).toBe(200);
  expect(sync).toHaveBeenCalledExactlyOnceWith({}, expect.objectContaining({ environment: "sandbox" }), "1234-1610641025-49201");
});
it("accepts repeats and unknown payments, and asks for a retry only when one can help", async () => {
  for (const [result, status] of [[{ ok: true, outcome: "unchanged" }, 200], [{ ok: true, outcome: "unknown" }, 200], [{ ok: false, reason: "not_found" }, 200],
    [{ ok: false, reason: "retry" }, 503]] as const) {
    sync.mockResolvedValueOnce(result);
    expect(await post(notice())).toBe(status);
  }
  sync.mockRejectedValueOnce(new Error("private detail"));
  expect(await post(notice())).toBe(503);
});
it("ignores other kinds of notice", async () => {
  expect(await post(notice({ event: "nequi_token.updated" }))).toBe(200);
  expect(sync).not.toHaveBeenCalled();
});
