import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { capiConfig, capiEvent, deliverCapi, type CapiConfig, type CapiJob } from "./capi";
import type { SupabaseClient } from "@supabase/supabase-js";
const config: CapiConfig = { dataset: "123", token: "secret", version: "v25.0", sourceUrl: "https://novi.test/request", target: "123:live" };
const time = new Date().toISOString();
const job: CapiJob = { event_id: "41111111-1111-4111-8111-111111111111", lease_id: crypto.randomUUID(), attempts: 1, name: "SubmitRequest", occurred_at: time, request_created_at: time, payload: {}, attribution: { advertising_consent: true, _fbp: "fb.1.1700000000000.123" }, user_agent: "Test browser" };
afterEach(() => vi.unstubAllEnvs());
function database(jobs = [job]) {
  const update = vi.fn().mockResolvedValue({ data: "sent", error: null });
  const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
    if (name === "begin_meta_capi_send") return { data: true, error: null };
    if (name === "finish_meta_capi_send") {
      update(args);
      return { data: args.p_status, error: null };
    }
    return { data: jobs, error: null };
  });
  return { db: { rpc } as unknown as SupabaseClient, update };
}
describe("Meta CAPI delivery", () => {
  it("maps an explicit WhatsApp click to Contact using the shared browser ID without money or contact details", () => {
    const event = capiEvent({ ...job, name: "WhatsAppClick" }, config);
    expect(event).toEqual({ event_name: "Contact", event_id: job.event_id,
      event_time: Math.floor(Date.parse(time) / 1000), action_source: "website",
      event_source_url: config.sourceUrl, user_data: { fbp: "fb.1.1700000000000.123", client_user_agent: "Test browser" } });
    expect(() => capiEvent({ ...job, name: "WhatsAppClick", user_agent: null }, config)).toThrow("ineligible");
    expect(() => capiEvent({ ...job, name: "WhatsAppClick", attribution: null }, config)).toThrow("ineligible");
  });
  it("is disabled by default and rejects mismatched dataset, unversioned API and unsafe source URLs", () => {
    expect(capiConfig()).toBeNull();
    vi.stubEnv("META_CAPI_ENABLED", "true"); vi.stubEnv("META_CAPI_DATASET_ID", "123"); vi.stubEnv("META_CAPI_ACCESS_TOKEN", "secret"); vi.stubEnv("META_CAPI_GRAPH_VERSION", "v25.0"); vi.stubEnv("META_CAPI_LEAD_SOURCE_URL", "https://novi.test/request");
    expect(capiConfig()).toMatchObject(config);
    vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "456"); expect(capiConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "123"); vi.stubEnv("META_CAPI_LEAD_SOURCE_URL", "https://novi.test/request?email=secret"); expect(capiConfig()).toBeNull();
  });
  it("claims only the persisted event for immediate delivery", async () => {
    const { db } = database([]);
    await deliverCapi(db, config, vi.fn(), job.event_id);
    expect(db.rpc).toHaveBeenCalledWith("claim_meta_capi_event", { p_target: config.target, p_event_id: job.event_id });
  });
  it("shares Pixel Lead ID, original time and canonical URL without contact data", () => {
    expect(capiEvent(job, config)).toMatchObject({ event_name: "Lead", event_id: job.event_id, action_source: "website", event_source_url: config.sourceUrl, user_data: { fbp: "fb.1.1700000000000.123", client_user_agent: "Test browser" } });
    expect(() => capiEvent({ ...job, attribution: null }, config)).toThrow("ineligible");
    expect(() => capiEvent({ ...job, user_agent: null }, config)).toThrow("ineligible");
    expect(() => capiEvent({ ...job, occurred_at: "2000-01-01" }, config)).toThrow("expired");
  });
  it("uses the original lead timestamp for fbclid, including a later Purchase", () => {
    const event = capiEvent({ ...job, name: "OrderConverted", attribution: { advertising_consent: true, fbclid: "abc" }, request_created_at: "2026-01-01T00:00:00Z", payload: { criterion: "agreed-payment-v1", threshold: 300, order_total: 600, quoted_total: 700, amount_paid: 350, conversion_value: 350, currency: "COP" } }, config);
    expect(event).toMatchObject({ event_name: "Purchase", action_source: "system_generated", custom_data: { value: 350, currency: "COP" }, user_data: { fbc: "fb.1.1767225600000.abc" } });
    expect(event).not.toHaveProperty("event_source_url");
  });
  it("acknowledges only accepted events, keeps secrets outside the URL and separates test mode", async () => {
    const { db, update } = database(); const send = vi.fn().mockResolvedValue(Response.json({ events_received: 1 }));
    expect(await deliverCapi(db, { ...config, testCode: "TEST123" }, send)).toEqual({ sent: 1, retry: 0, failed: 0, skipped: 0 });
    expect(send.mock.calls[0][0]).toBe("https://graph.facebook.com/v25.0/123/events");
    expect(JSON.parse(send.mock.calls[0][1].body)).toMatchObject({ test_event_code: "TEST123", data: [{ event_id: job.event_id }] });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ p_status: "sent" }));
  });
  it.each([429, 500])("retries provider %i with backoff without replacing event ID/time", async (status) => {
    const { db, update } = database(); const send = vi.fn().mockResolvedValue(Response.json({ error: {} }, { status }));
    expect((await deliverCapi(db, config, send)).retry).toBe(1);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ p_status: "pending", p_reason: "provider" }));
  });
  it("retries an ambiguous successful HTTP response without treating it as acknowledged", async () => {
    const { db, update } = database();
    expect((await deliverCapi(db, config, vi.fn().mockResolvedValue(Response.json({})))).retry).toBe(1);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ p_status: "pending" }));
  });
  it("isolates network failures and terminal rejection; never sends expired/ineligible events", async () => {
    let f = database(); expect((await deliverCapi(f.db, config, vi.fn().mockRejectedValue(new Error("token")))).retry).toBe(1);
    f = database(); expect((await deliverCapi(f.db, config, vi.fn().mockResolvedValue(Response.json({ error: {} }, { status: 400 })))).failed).toBe(1);
    f = database([{ ...job, attribution: null }]); const send = vi.fn(); expect((await deliverCapi(f.db, config, send)).skipped).toBe(1); expect(send).not.toHaveBeenCalled();
  });
});

describe("CAPI current authorization", () => {
  it("does not send a leased event if consent was revoked before dispatch", async () => {
    const { db } = database();
    vi.mocked(db.rpc).mockImplementation(((name: string) => Promise.resolve( ({ data: name === "claim_meta_capi" ? [job] : false, error: null })) as unknown) as typeof db.rpc);
    const send = vi.fn();
    expect((await deliverCapi(db, config, send)).skipped).toBe(1);
    expect(send).not.toHaveBeenCalled();
  });
  it("fails closed when the authorization lookup is unavailable", async () => {
    const { db } = database();
    vi.mocked(db.rpc).mockImplementation(((name: string) => Promise.resolve( ({ data: name === "claim_meta_capi" ? [job] : null, error: name === "begin_meta_capi_send" ? { message: "offline" } : null })) as unknown) as typeof db.rpc);
    const send = vi.fn();
    await expect(deliverCapi(db, config, send)).rejects.toThrow("queue_unavailable");
    expect(send).not.toHaveBeenCalled();
  });
  it("reports a cancelled retry when revocation occurs during a failed send", async () => {
    const { db } = database();
    vi.mocked(db.rpc).mockImplementation(((name: string) => Promise.resolve( ({ data: name === "claim_meta_capi" ? [job] : name === "begin_meta_capi_send" ? true : "skipped", error: null })) as unknown) as typeof db.rpc);
    expect(await deliverCapi(db, config, vi.fn().mockRejectedValue(new Error("network")))).toEqual({ sent: 0, retry: 0, failed: 0, skipped: 1 });
  });
});
