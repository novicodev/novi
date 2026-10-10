import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { anonClient, plainUserClient, serviceClient } from "./helpers";
vi.mock("server-only", () => ({}));
import { deliverCapi, type CapiConfig } from "@/lib/analytics/capi";
const config: CapiConfig = { dataset: "123", token: "test", version: "v25.0", sourceUrl: "https://novi.test/request", target: "123:test-consent" };
async function fixture(state = "granted") {
  const db = serviceClient(); const id = crypto.randomUUID();
  expect((await db.rpc("set_advertising_consent", { p_id: id, p_state: state, p_version: 1 })).error).toBeNull();
  const saved = await db.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`, idempotency_hash: createHash("sha256").update(crypto.randomUUID()).digest("hex"), contact_name: "Consent fixture", contact_channel: "email", contact_value: "consent@novi.test", event_type: "xv", consent_at: new Date().toISOString(), source: "landing", advertising_consent_id: id, advertising_consent_revision: 1, attribution: { advertising_consent: true, _fbp: "fb.1.1700000000000.123" }, analytics_user_agent: "Synthetic browser" }).select("id,analytics_lead_id,attribution").single();
  expect(saved.error).toBeNull();
  return { db, id, eventId: saved.data!.analytics_lead_id, requestId: saved.data!.id, attribution: saved.data!.attribution };
}
async function change(f: Awaited<ReturnType<typeof fixture>>, state: string) {
  expect((await f.db.rpc("set_advertising_consent", { p_id: f.id, p_state: state, p_version: 1 })).error).toBeNull();
}
async function claim(f: Awaited<ReturnType<typeof fixture>>) {
  const result = await f.db.rpc("claim_meta_capi_event", { p_event_id: f.eventId, p_target: config.target });
  expect(result.error).toBeNull(); return result.data;
}
describe("persistent advertising authorization and CAPI races", () => {
  it("denies direct table and RPC access to anonymous and ordinary authenticated roles", async () => {
    for (const db of [anonClient(), await plainUserClient()]) {
      expect((await db.from("advertising_consents").select("id")).error).not.toBeNull();
      expect((await db.rpc("set_advertising_consent", { p_id: crypto.randomUUID(), p_state: "granted", p_version: 1 })).error).not.toBeNull();
      expect((await db.rpc("begin_meta_capi_send", { p_event_id: crypto.randomUUID(), p_target: config.target, p_lease_id: crypto.randomUUID() })).error).not.toBeNull();
    }
  });
  it("keeps commercial requests while refusing advertising and legacy client claims", async () => {
    const f = await fixture("denied");
    expect(f.attribution).not.toHaveProperty("advertising_consent");
    expect(await claim(f)).toEqual([]);
    const request = await f.db.from("service_requests").select("status,contact_name").eq("id", f.requestId).single();
    expect(request.data).toMatchObject({ status: "new", contact_name: "Consent fixture" });
  });
  it("cancels a leased event before send, and neither cron nor reacceptance revives it", async () => {
    const f = await fixture(); const jobs = await claim(f); expect(jobs).toHaveLength(1);
    await change(f, "denied");
    const permission = await f.db.rpc("begin_meta_capi_send", { p_event_id: f.eventId, p_target: config.target, p_lease_id: jobs[0].lease_id });
    expect(permission.error).toBeNull(); expect(permission.data).toBe(false);
    expect(await claim(f)).toEqual([]);
    await change(f, "granted"); expect(await claim(f)).toEqual([]);
    const transport = vi.fn().mockResolvedValue(Response.json({ events_received: 1 })); await deliverCapi(f.db, config, transport); expect(transport.mock.calls.some((call) => JSON.parse(call[1].body).data[0].event_id === f.eventId)).toBe(false);
  });
  it("uses a single lease under concurrent workers and permits only one dispatch per lease", async () => {
    const f = await fixture();
    const results = await Promise.all([claim(f), claim(f)]);
    const jobs = results.flat(); expect(jobs).toHaveLength(1);
    const params = { p_event_id: f.eventId, p_target: config.target, p_lease_id: jobs[0].lease_id };
    const starts = await Promise.all([f.db.rpc("begin_meta_capi_send", params), f.db.rpc("begin_meta_capi_send", params)]);
    starts.forEach((result) => expect(result.error).toBeNull());
    expect(starts.map((result) => result.data).sort()).toEqual([false, true]);
  });
  it.each(["sent", "pending"])("handles revocation during an authorized in-flight %s outcome", async (outcome) => {
    const f = await fixture(); let entered!: () => void; let finish!: (response: Response) => void;
    const sending = new Promise<void>((resolve) => { entered = resolve; });
    const response = new Promise<Response>((resolve) => { finish = resolve; });
    const transport = vi.fn(() => { entered(); return response; });
    const work = deliverCapi(f.db, config, transport, f.eventId); await sending;
    await change(f, "denied");
    finish(outcome === "sent" ? Response.json({ events_received: 1 }) : Response.json({}, { status: 500 }));
    const counts = await work; expect(counts[outcome === "sent" ? "sent" : "skipped"]).toBe(1);
    expect((await f.db.from("meta_capi_deliveries").select("status").eq("event_id", f.eventId).single()).data?.status).toBe(outcome === "sent" ? "sent" : "skipped");
    const retry = vi.fn().mockResolvedValue(Response.json({ events_received: 1 })); await deliverCapi(f.db, config, retry); expect(retry.mock.calls.some((call) => JSON.parse(call[1].body).data[0].event_id === f.eventId)).toBe(false);
  });
  it("checks expiration at dispatch, even if a worker holds an earlier grant", async () => {
    const f = await fixture(); const [job] = await claim(f);
    expect((await f.db.from("advertising_consents").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("id", f.id)).error).toBeNull();
    expect((await f.db.rpc("begin_meta_capi_send", { p_event_id: f.eventId, p_target: config.target, p_lease_id: job.lease_id })).data).toBe(false);
  });
});
