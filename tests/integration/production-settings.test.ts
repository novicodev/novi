import { beforeAll, describe, expect, it } from "vitest";
import { adminClient, anonClient, plainUserClient, serviceClient } from "./helpers";
import { defaultRosaSettings } from "@/invitations/runtime/productionSettings";
import { buildOrderSnapshot } from "@/lib/commercial/order";
import { hashOnboardingToken } from "@/lib/onboarding/access";

const service = serviceClient();
let actorId: string;
beforeAll(async () => { actorId = (await (await adminClient()).auth.getUser()).data.user!.id; });
async function fixture(design = "rosa-ceremonial", paid = true) {
  const request = await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
    idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "Synthetic recipe",
    contact_channel: "email", contact_value: "recipe@novi.test", event_type: "xv", consent_at: new Date().toISOString(),
    source: "integration", status: "qualified", catalog_design_id: design }).select("id,updated_at").single();
  expect(request.error).toBeNull();
  const snapshot = buildOrderSnapshot({ eventName: "Synthetic XV", catalogDesignId: design as "rosa-ceremonial", confirmedAddonIds: [], paymentMode: "full" });
  const result = await service.rpc("confirm_base_invitation_request", { p_request_id: request.data!.id,
    p_event_name: "Synthetic XV", p_catalog_design_id: design, p_total: snapshot.agreedTotal,
    p_deposit: snapshot.payment.amount, p_confirmed_addons: [], p_expected_updated_at: request.data!.updated_at,
    p_actor_user_id: actorId, p_commercial_snapshot: snapshot });
  expect(result.error).toBeNull();
  const projectId = result.data.project_id as string;
  if (paid) expect((await service.from("project_payments").insert({ project_id: projectId, amount: snapshot.agreedTotal,
    payment_type: "deposit", method: "other", status: "confirmed", paid_at: new Date().toISOString(),
    source: "gateway", provider: "local-fixture", external_id: crypto.randomUUID() })).error).toBeNull();
  const save = (revision = 0, patch = {}) => service.rpc("save_project_production_settings", { p_project_id: projectId,
    p_actor_user_id: actorId, p_expected_revision: revision, p_settings: { ...defaultRosaSettings(), revision: revision + 1, ...patch } });
  const event = () => service.from("events").select("id,runtime_revision,runtime_draft_stale,runtime_approved_fingerprint,published_runtime").eq("project_id", projectId).single();
  return { projectId, save, event };
}

describe.sequential("private pinned production settings", () => {
  it("requires confirmed family, commercial readiness and explicit operator activation", async () => {
    expect((await (await fixture("vino-editorial")).save()).error?.message).toContain("pending adaptation");
    expect((await (await fixture("rosa-ceremonial", false)).save()).error?.message).toContain("Confirmed scope");
    const f = await fixture();
    expect((await service.from("projects").select("production_settings").eq("id", f.projectId).single()).data?.production_settings).toBeNull();
    expect((await f.save()).error).toBeNull();
    expect((await f.save()).error?.message).toContain("revision conflict");
    expect((await f.save(1, { palette: "marfil-ciruela" })).error).toBeNull();
  });
  it("serializes two settings submissions and rejects forged media/release", async () => {
    const f = await fixture();
    const results = await Promise.all([f.save(), f.save(0, { palette: "marfil-ciruela" })]);
    expect(results.filter((r) => !r.error)).toHaveLength(1);
    expect(results.filter((r) => r.error)).toHaveLength(1);
    expect((await f.save(1, { heroAssetId: crypto.randomUUID() })).error).not.toBeNull();
    expect((await f.save(1, { release: { implementationKey: "rosa-ceremonial", version: 2 } })).error).not.toBeNull();
  });
  it("settings and source changes invalidate approval and reject stale event CAS, preserving public data", async () => {
    const f = await fixture();
    expect((await f.save()).error).toBeNull();
    const first = (await f.event()).data!;
    const publicSnapshot = { synthetic: "previous-snapshot" };
    expect((await service.from("events").update({ runtime_draft_stale: false, published_runtime: publicSnapshot,
      runtime_approved_fingerprint: "a".repeat(64), runtime_approved_at: new Date().toISOString(),
      runtime_approved_by: actorId, runtime_approval_policy: "manual" }).eq("id", first.id)).error).toBeNull();
    const before = (await f.event()).data!;
    expect((await f.save(1)).error).toBeNull();
    const after = (await f.event()).data!;
    expect(after.runtime_revision).toBeGreaterThan(before.runtime_revision);
    expect(after).toMatchObject({ runtime_draft_stale: true, runtime_approved_fingerprint: null, published_runtime: publicSnapshot });
    const stale = await service.from("events").update({ runtime_draft_stale: false }).eq("id", first.id).eq("runtime_revision", before.runtime_revision).select("id");
    expect(stale.error).toBeNull(); expect(stale.data).toEqual([]);
    await service.from("events").update({ form_answers: { type: "xv", xvDisplayName: "New name" } }).eq("id", first.id);
    expect((await f.event()).data!.runtime_revision).toBeGreaterThan(after.runtime_revision);
  });
  it("rejects cross-project media and isolates settings of two projects", async () => {
    const a = await fixture(); const b = await fixture();
    const id = crypto.randomUUID();
    expect((await service.from("project_assets").insert({ id, project_id: a.projectId,
      storage_path: `${a.projectId}/assets/${id}.png`, filename: "synthetic.png", mime_type: "image/png", byte_size: 100,
      purpose: "invitation", asset_intent: "hero", usage_consent_at: new Date().toISOString(), approved_alt: "Synthetic" })).error).toBeNull();
    expect((await a.save(0, { heroAssetId: id })).error).toBeNull();
    expect((await b.save(0, { heroAssetId: id })).error?.message).toContain("Unauthorized hero asset");
    expect((await b.save(0, { palette: "marfil-ciruela" })).error).toBeNull();
    const stored = await service.from("projects").select("id,production_settings").in("id", [a.projectId, b.projectId]);
    expect(stored.data!.find((p) => p.id === a.projectId)!.production_settings.heroAssetId).toBe(id);
    expect(stored.data!.find((p) => p.id === b.projectId)!.production_settings.heroAssetId).toBeNull();
  });
  it("commercial mutations invalidate even when the draft was already stale", async () => {
    const f = await fixture();
    const before = (await f.event()).data!;
    const payment = await service.from("project_payments").select("id").eq("project_id", f.projectId).single();
    expect((await service.from("project_payments").update({ status: "refunded" }).eq("id", payment.data!.id)).error).toBeNull();
    const after = (await f.event()).data!;
    expect(after.runtime_revision).toBeGreaterThan(before.runtime_revision);
    expect(after.runtime_draft_stale).toBe(true);
    expect((await f.save()).error).not.toBeNull();
  });
  it("settings remain admin-only, RPC is service-only and public view excludes them", async () => {
    const f = await fixture();
    expect((await f.save()).error).toBeNull();
    for (const client of [anonClient(), await plainUserClient(), await adminClient()]) {
      expect((await client.rpc("save_project_production_settings", { p_project_id: f.projectId, p_actor_user_id: actorId, p_expected_revision: 1, p_settings: { ...defaultRosaSettings(), revision: 2 } })).error).not.toBeNull();
    }
    expect((await anonClient().from("projects").select("production_settings").eq("id", f.projectId)).error).not.toBeNull();
    expect((await (await plainUserClient()).from("projects").select("production_settings").eq("id", f.projectId)).data).toEqual([]);
    expect((await (await adminClient()).from("projects").update({ production_settings: { ...defaultRosaSettings(), revision: 2 } }).eq("id", f.projectId)).error).not.toBeNull();
    expect((await anonClient().from("published_invitations").select("production_settings")).error).not.toBeNull();
  });
});
