import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { serviceClient, anonClient, plainUserClient } from "./helpers";
vi.mock("server-only", () => ({}));
import { capiEvent, deliverCapi, type CapiConfig, type CapiJob } from "@/lib/analytics/capi";
import { createFixtureProject } from "./project-fixtures";
const cfg = (target: string): CapiConfig => ({ target, dataset: "123", token: "mock-secret", version: "v25.0", sourceUrl: "https://novi.test/request" });
async function fixture() {
  const db = serviceClient(); const id = crypto.randomUUID();
  expect((await db.rpc("set_advertising_consent", { p_id: id, p_state: "granted", p_version: 1 })).error).toBeNull();
  const { data, error } = await db.from("service_requests").insert({ public_ref: `sol-${id.replaceAll("-", "").slice(0, 12)}`, idempotency_hash: createHash("sha256").update(id).digest("hex"), contact_name: "CAPI synthetic fixture", contact_channel: "email", contact_value: `${id}@novi.test`, event_type: "xv", consent_at: new Date().toISOString(), source: "landing", advertising_consent_id: id, advertising_consent_revision: 1, attribution: { advertising_consent: true, _fbp: "fb.1.1700000000000.123" }, analytics_user_agent: "Synthetic browser" }).select("id,analytics_lead_id").single();
  expect(error).toBeNull(); return { db, request: data!, consentId: id };
}
describe("private durable CAPI delivery", () => {

  it("delivers new consented Contact with the click ID once, excluding legacy/unconsented clicks and revocations", async () => {
    const f = await fixture();
    const target = `123:test:${crypto.randomUUID()}`;
    const clickId = crypto.randomUUID();
    const legacyId = crypto.randomUUID();
    const deniedId = crypto.randomUUID();
    const attribution = { advertising_consent: true, _fbp: "fb.1.1700000000000.123" };
    const rows = [
      { id: clickId, advertising_consent_revision: 1, attribution },
      { id: legacyId, advertising_consent_revision: null, attribution },
      { id: deniedId, advertising_consent_revision: null, attribution: null },
    ].map(row => ({ ...row, name: "WhatsAppClick", request_id: f.request.id, payload: {}, dedupe_key: `interaction:${row.id}` }));
    expect((await f.db.from("commercial_analytics_events").upsert(rows, { onConflict: "dedupe_key", ignoreDuplicates: true })).error).toBeNull();
    expect((await f.db.from("commercial_analytics_events").upsert(rows, { onConflict: "dedupe_key", ignoreDuplicates: true })).error).toBeNull();
    const send = vi.fn().mockResolvedValue(Response.json({ events_received: 1 }));
    expect((await deliverCapi(f.db, cfg(target), send, clickId)).sent).toBe(1);
    const event = JSON.parse(send.mock.calls[0][1].body).data[0];
    expect(event).toMatchObject({ event_name: "Contact", event_id: clickId, action_source: "website" });
    expect(event).not.toHaveProperty("custom_data");
    await deliverCapi(f.db, cfg(target), send, clickId);
    for (const id of [legacyId, deniedId]) await deliverCapi(f.db, cfg(target), send, id);
    expect(send).toHaveBeenCalledTimes(1);
    // Recovery uses the same event identity and skips a Contact already sent immediately.
    const recoveryId = crypto.randomUUID();
    expect((await f.db.from("commercial_analytics_events").insert({ id: recoveryId, name: "WhatsAppClick", request_id: f.request.id,
      payload: {}, attribution, advertising_consent_revision: 1, dedupe_key: `interaction:${recoveryId}` })).error).toBeNull();
    expect((await f.db.from("meta_capi_deliveries").insert({ event_id: recoveryId, target, next_attempt_at: "2000-01-01" })).error).toBeNull();
    await deliverCapi(f.db, cfg(target), send);
    const deliveredIds = send.mock.calls.map(call => JSON.parse(call[1].body).data[0].event_id);
    expect(deliveredIds.filter(id => id === clickId)).toHaveLength(1);
    expect(deliveredIds.filter(id => id === recoveryId)).toHaveLength(1);
    expect(deliveredIds).not.toContain(legacyId);
    expect(deliveredIds).not.toContain(deniedId);
    const sentBeforeRevocation = send.mock.calls.length;
    const revokeTarget = `${target}-revoke`;
    expect((await f.db.rpc("claim_meta_capi_event", { p_target: revokeTarget, p_event_id: clickId })).data).toHaveLength(1);
    expect((await f.db.rpc("set_advertising_consent", { p_id: f.consentId, p_state: "denied", p_version: 1 })).error).toBeNull();
    await deliverCapi(f.db, cfg(revokeTarget), send, clickId);
    expect(send).toHaveBeenCalledTimes(sentBeforeRevocation);
    expect((await f.db.from("meta_capi_deliveries").select("status").eq("target", revokeTarget).eq("event_id", clickId).single()).data?.status).toBe("skipped");
    await f.db.from("meta_capi_deliveries").delete().in("target", [target, revokeTarget]);
  });

  it("targets a new event despite backlog and shares leases with cron", async () => {
    const old = await fixture(); const fresh = await fixture(); const target = `123:test:${crypto.randomUUID()}`;
    const send = vi.fn().mockResolvedValue(Response.json({ events_received: 1 }));
    expect((await deliverCapi(fresh.db, cfg(target), send, fresh.request.analytics_lead_id)).sent).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(send.mock.calls[0][1].body).data[0].event_id).toBe(fresh.request.analytics_lead_id);
    expect((await fresh.db.from("meta_capi_deliveries").select().eq("target", target).eq("event_id", old.request.analytics_lead_id)).data).toEqual([]);
    await deliverCapi(fresh.db, cfg(target), send, fresh.request.analytics_lead_id);
    expect(send).toHaveBeenCalledTimes(1);
    // Make this owned pending fixture due before unrelated local backlog.
    expect((await fresh.db.from("meta_capi_deliveries").insert({ target, event_id: old.request.analytics_lead_id, next_attempt_at: "2000-01-01" })).error).toBeNull();
    await deliverCapi(fresh.db, cfg(target), send);
    const ids = send.mock.calls.map(call => JSON.parse(call[1].body).data[0].event_id);
    expect(ids.filter(id => id === fresh.request.analytics_lead_id)).toHaveLength(1);
    expect(ids).toContain(old.request.analytics_lead_id);
    const leased = await fixture(); const t2 = `${target}-concurrent`;
    const claims = await Promise.all([
      fresh.db.rpc("claim_meta_capi_event", { p_target: t2, p_event_id: leased.request.analytics_lead_id }),
      fresh.db.rpc("claim_meta_capi", { p_target: t2, p_limit: 20 }),
    ]);
    for (const claim of claims) expect(claim.error).toBeNull();
    expect(claims.flatMap(c => c.data as CapiJob[]).filter(j => j.event_id === leased.request.analytics_lead_id)).toHaveLength(1);
    await fresh.db.from("meta_capi_deliveries").delete().in("target", [target, t2]);
  });
  it("claims disjoint leases concurrently and retries with the original identity after failure", async () => {
    const f = await fixture(); const target = `123:test:${crypto.randomUUID()}`;
    const claims = await Promise.all([f.db.rpc("claim_meta_capi_event", { p_target: target, p_event_id: f.request.analytics_lead_id }), f.db.rpc("claim_meta_capi_event", { p_target: target, p_event_id: f.request.analytics_lead_id })]);
    for (const result of claims) expect(result.error).toBeNull();
    const jobs = claims.flatMap((result) => result.data as CapiJob[]);
    expect(jobs.filter((job) => job.event_id === f.request.analytics_lead_id)).toHaveLength(1);
    expect(new Set(jobs.map((j) => j.event_id)).size).toBe(jobs.length);
    const original = jobs.find((j) => j.event_id === f.request.analytics_lead_id)!;
    // Expired leases recover a worker crash; retry time and ID remain canonical.
    expect((await f.db.from("meta_capi_deliveries").update({ lease_until: "2000-01-01" }).eq("target", target)).error).toBeNull();
    const reclaimed = await f.db.rpc("claim_meta_capi_event", { p_target: target, p_event_id: f.request.analytics_lead_id });
    expect(reclaimed.error).toBeNull();
    const retry = (reclaimed.data as CapiJob[]).find((j) => j.event_id === original.event_id)!;
    expect(retry.lease_id).not.toBe(original.lease_id); expect(retry.attempts).toBe(2);
    expect(capiEvent(retry, cfg(target))).toEqual(capiEvent(original, cfg(target)));
    const stale = await f.db.from("meta_capi_deliveries").update({ status: "sent" }).eq("event_id", original.event_id).eq("target", target).eq("lease_id", original.lease_id).select();
    expect(stale.data).toEqual([]);
    await f.db.from("meta_capi_deliveries").delete().eq("target", target);
  });
  it("persists accepted deliveries, skips cleared consent, and does not resend acknowledged events", async () => {
    const f = await fixture(); const target = `123:test:${crypto.randomUUID()}`; const sent: string[] = [];
    await deliverCapi(f.db, cfg(target), async (_url, options) => {
      sent.push(JSON.parse(options!.body as string).data[0].event_id);
      return Response.json({ events_received: 1 });
    }, f.request.analytics_lead_id);
    expect(sent).toContain(f.request.analytics_lead_id);
    const row = await f.db.from("meta_capi_deliveries").select("status,sent_at").eq("target", target).eq("event_id", f.request.analytics_lead_id).single();
    expect(row.data).toMatchObject({ status: "sent", sent_at: expect.any(String) });
    const again: string[] = []; await deliverCapi(f.db, cfg(target), async (_url, options) => { again.push(JSON.parse(options!.body as string).data[0].event_id); return Response.json({ events_received: 1 }); }, f.request.analytics_lead_id);
    expect(again).not.toContain(f.request.analytics_lead_id);
    // Queued but no longer consented evidence must never be transmitted.
    const t2 = `${target}-revoked`; const claim = await f.db.rpc("claim_meta_capi_event", { p_target: t2, p_event_id: f.request.analytics_lead_id }); expect(claim.error).toBeNull();
    await f.db.from("service_requests").update({ attribution: null, analytics_user_agent: null }).eq("id", f.request.id);
    await f.db.from("meta_capi_deliveries").update({ lease_until: "2000-01-01" }).eq("target", t2);
    const revoked: string[] = []; await deliverCapi(f.db, cfg(t2), async (_url, options) => { revoked.push(JSON.parse(options!.body as string).data[0].event_id); return Response.json({ events_received: 1 }); }, f.request.analytics_lead_id);
    expect(revoked).not.toContain(f.request.analytics_lead_id);
    expect((await f.db.from("meta_capi_deliveries").select("status").eq("target", t2).eq("event_id", f.request.analytics_lead_id).single()).data?.status).toBe("skipped");
    await f.db.from("meta_capi_deliveries").delete().in("target", [target, t2]);
  });
  it("delivers Purchase from canonical paid-order conversion once, preserving frozen money", async () => {
    const f = await fixture(); const project = await createFixtureProject(f.db, "capi-paid");
    const orderId = (await f.db.from("projects").select("order_id").eq("id", project.id).single()).data!.order_id;
    expect((await f.db.from("service_requests").update({ project_id: project.id }).eq("id", f.request.id)).error).toBeNull();
    expect((await f.db.from("orders").update({ confirmed_addons: [], deposit_amount: 50000 }).eq("id", orderId)).error).toBeNull();
    expect((await f.db.from("project_payments").insert({ project_id: project.id, amount: 55000, status: "confirmed", payment_type: "deposit", method: "other", source: "gateway", provider: "capi-test", external_id: crypto.randomUUID(), paid_at: new Date().toISOString() })).error).toBeNull();
    const conversion = await f.db.from("commercial_analytics_events").select("id,payload").eq("name", "OrderConverted").eq("order_id", orderId).single();
    expect(conversion.error).toBeNull();
    const target = `123:test:${crypto.randomUUID()}`; const events: Record<string, unknown>[] = [];
    await deliverCapi(f.db, cfg(target), async (_url, options) => { events.push(JSON.parse(options!.body as string).data[0]); return Response.json({ events_received: 1 }); }, conversion.data!.id);
    expect(events.filter((event) => event.event_id === conversion.data!.id)).toEqual([expect.objectContaining({ event_name: "Purchase", custom_data: { currency: "COP", value: 55000 } })]);
    await f.db.from("meta_capi_deliveries").delete().eq("target", target);
  });
  it("denies anonymous/authenticated queue access and claims", async () => {
    for (const db of [anonClient(), await plainUserClient()]) {
      expect((await db.from("meta_capi_deliveries").select("event_id")).error).not.toBeNull();
      expect((await db.rpc("claim_meta_capi", { p_target: "123:live" })).error).not.toBeNull();
      expect((await db.rpc("claim_meta_capi_event", { p_target: "123:live", p_event_id: crypto.randomUUID() })).error).not.toBeNull();
      expect((await db.rpc("claim_meta_capi_scoped", { p_target: "123:live", p_limit: 1, p_event_id: null })).error).not.toBeNull();
    }
  });
});
