vi.mock("@/lib/analytics/capi-immediate", () => ({ scheduleCapiEvent: vi.fn() }));
import { scheduleCapiEvent } from "@/lib/analytics/capi-immediate";
import { serverConsent } from "@/lib/analytics/server-consent";
vi.mock("@/lib/analytics/server-consent", () => ({ serverConsent: vi.fn().mockResolvedValue(null) }));
import { beforeEach, describe, expect, it, vi } from "vitest";
const { sink, lookup, limiter, client } = vi.hoisted(() => ({ sink: vi.fn(), lookup: vi.fn(), limiter: vi.fn(), client: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: client }));
import { POST } from "./route";

beforeEach(() => {
  vi.stubEnv("SERVICE_REQUEST_HMAC_SECRET", "analytics-test-secret");
  vi.mocked(serverConsent).mockReset().mockResolvedValue(null);
  vi.mocked(scheduleCapiEvent).mockReset();
  sink.mockReset().mockResolvedValue({ error: null });
  lookup.mockReset().mockResolvedValue({ data: { id: crypto.randomUUID(), attribution: { utm_campaign: "original" } }, error: null });
  limiter.mockReset().mockResolvedValue({ data: true, error: null });
  client.mockReset().mockReturnValue({ rpc: limiter, from: () => ({ upsert: sink, select: () => ({ eq: () => ({ maybeSingle: lookup }) }) }) });
});
function request(body: unknown, origin = "http://localhost:3100") {
  return new Request("http://localhost:3100/api/analytics", { method: "POST", headers: { origin, "Content-Type": "application/json" }, body: JSON.stringify(body) });
}
describe("bounded public event boundary", () => {
  it("schedules Contact only after persistence with the click ID and matching current request consent", async () => {
    const consentId = crypto.randomUUID();
    vi.mocked(serverConsent).mockResolvedValue({ id: consentId, state: "granted", revision: 2, version: 1, expires_at: "2099-01-01" });
    lookup.mockResolvedValue({ data: { id: crypto.randomUUID(), advertising_consent_id: consentId,
      advertising_consent_revision: 2, attribution: { advertising_consent: true, _fbp: "fb.1.1700000000000.123" } }, error: null });
    const occurrenceId = crypto.randomUUID();
    const event = { name: "WhatsAppClick", occurrenceId, payload: { reference: "sol-123456789abc" } };
    expect((await POST(request(event))).status).toBe(204);
    expect(sink).toHaveBeenCalledWith(expect.objectContaining({ id: occurrenceId, advertising_consent_revision: 2 }), expect.anything());
    expect(scheduleCapiEvent).toHaveBeenCalledWith(occurrenceId);
    vi.mocked(scheduleCapiEvent).mockClear();
    sink.mockResolvedValue({ error: new Error("offline") });
    expect((await POST(request(event))).status).toBe(503);
    expect(scheduleCapiEvent).not.toHaveBeenCalled();
  });
  it.each(["other-browser", "old-revision", "denied"])("keeps the internal WhatsApp click but does not authorize Contact for %s consent", async (reason) => {
    const consentId = crypto.randomUUID();
    vi.mocked(serverConsent).mockResolvedValue({ id: reason === "other-browser" ? crypto.randomUUID() : consentId,
      state: reason === "denied" ? "denied" : "granted", revision: reason === "old-revision" ? 2 : 1, version: 1, expires_at: "2099-01-01" });
    lookup.mockResolvedValue({ data: { id: crypto.randomUUID(), advertising_consent_id: consentId,
      advertising_consent_revision: 1, attribution: { advertising_consent: true, _fbp: "fb.1.1700000000000.123" } }, error: null });
    expect((await POST(request({ name: "WhatsAppClick", occurrenceId: crypto.randomUUID(), payload: { reference: "sol-123456789abc" } }))).status).toBe(204);
    expect(sink).toHaveBeenCalledWith(expect.objectContaining({ advertising_consent_revision: null, attribution: null }), expect.anything());
    expect(scheduleCapiEvent).not.toHaveBeenCalled();
  });
  it("rejects financial events, PII, oversize and foreign origins", async () => {
    expect((await POST(request({ name: "OrderConverted", occurrenceId: crypto.randomUUID(), payload: {} }))).status).toBe(400);
    expect((await POST(request({ name: "ViewCatalog", occurrenceId: crypto.randomUUID(), payload: { contact: "private" } }))).status).toBe(400);
    expect((await POST(request({ padding: "x".repeat(5000) }))).status).toBe(413);
    expect((await POST(request({}, "https://foreign.invalid"))).status).toBe(403);
    expect(client).not.toHaveBeenCalled();
  });
  it("accepts the actual browser Host when Next normalizes its internal URL", async () => {
    const r = new Request("http://localhost:3100/api/analytics", { method: "POST", headers: { host: "127.0.0.1:3100", origin: "http://127.0.0.1:3100" }, body: JSON.stringify({ name: "ViewCatalog", occurrenceId: crypto.randomUUID(), payload: {} }) });
    expect((await POST(r)).status).toBe(204);
  });
  it("uses atomic occurrence deduplication and server-owned request attribution", async () => {
    const occurrenceId = crypto.randomUUID();
    const event = { name: "WhatsAppClick", occurrenceId, payload: { reference: "sol-123456789abc" }, attribution: { utm_campaign: "forged" } };
    expect((await POST(request(event))).status).toBe(204);
    expect(sink).toHaveBeenCalledWith(expect.objectContaining({ dedupe_key: `interaction:${occurrenceId}`, payload: {}, attribution: { utm_campaign: "original" } }), { onConflict: "dedupe_key", ignoreDuplicates: true });
    lookup.mockResolvedValue({ data: null, error: null });
    expect((await POST(request(event))).status).toBe(400);
  });
  it("returns a retryable failure and strips advertising IDs without request consent", async () => {
    sink.mockResolvedValue({ error: new Error("sink unavailable") });
    expect((await POST(request({ name: "ViewCatalog", occurrenceId: crypto.randomUUID(), payload: {}, attribution: { utm_source: "meta", fbclid: "abc", advertising_consent: true } }))).status).toBe(503);
    expect(sink.mock.calls[0][0].attribution).toEqual({ utm_source: "meta" });
    limiter.mockResolvedValue({ data: false, error: null });
    expect((await POST(request({ name: "ViewCatalog", occurrenceId: crypto.randomUUID(), payload: {} }))).status).toBe(429);
  });
});
