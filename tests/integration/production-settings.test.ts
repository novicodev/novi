import { seedHistoricalClosure } from "../helpers/historical-closure";
import { beforeAll, describe, expect, it } from "vitest";
import { adminClient, anonClient, plainUserClient, serviceClient } from "./helpers";
import { defaultLuzSettings, defaultProductionSettings, defaultXvRomanticoSettings, defaultRosaSettings } from "@/invitations/runtime/productionSettings";
import { productionTemplateForDesign } from "@/invitations/templates/registry";
import { historicalOrder as buildOrderSnapshot } from "../helpers/commercial-fixtures";
import { hashOnboardingToken } from "@/lib/onboarding/access";

const service = serviceClient();
let actorId: string;
beforeAll(async () => { actorId = (await (await adminClient()).auth.getUser()).data.user!.id; });
async function fixture(design = "rosa-ceremonial", paid = true, variant?: string) {
  const request = await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
    idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "Synthetic recipe",
    contact_channel: "email", contact_value: "recipe@novi.test", event_type: design === "luz-de-gracia" ? "first-communion" : "xv", consent_at: new Date().toISOString(),
    source: "integration", status: "qualified", catalog_design_id: design }).select("id,updated_at").single();
  expect(request.error).toBeNull();
  const snapshot = { ...buildOrderSnapshot({ eventName: "Synthetic XV", catalogDesignId: design as "rosa-ceremonial", confirmedAddonIds: [], paymentMode: "full" }), ...(variant ? { variant: { id: variant } } : {}) };
  const result = await seedHistoricalClosure(service, { requestId: request.data!.id, eventName: "Synthetic XV", design,
    total: snapshot.agreedTotal, deposit: snapshot.payment.amount, addons: [], snapshot, actorId, expectedUpdatedAt: request.data!.updated_at });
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
    expect((await (await fixture("tierra-editorial")).save()).error?.message).toContain("Invalid production settings");
    expect((await (await fixture("rosa-ceremonial", false)).save()).error?.message).toContain("Confirmed scope");
    const f = await fixture();
    expect((await service.from("projects").select("production_settings").eq("id", f.projectId).single()).data?.production_settings).toBeNull();
    expect((await f.save()).error).toBeNull();
    expect((await f.save()).error?.message).toContain("revision conflict");
    expect((await f.save(1, { palette: "marfil-ciruela" })).error?.message).toContain("Release owns visual presets");
    expect((await f.save(1, { heroFocalPoint: "top" })).error).toBeNull();
  });
  it("serializes two settings submissions and rejects forged media/release", async () => {
    const f = await fixture();
    const results = await Promise.all([f.save(), f.save(0, { heroFocalPoint: "top" })]);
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
    expect((await b.save(0, { heroFocalPoint: "bottom" })).error).toBeNull();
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
  it("rejects incompatible authoritative variants rather than guessing a replacement", async () => {
    expect((await (await fixture("rosa-ceremonial", true, "retrato-suave")).save()).error?.message).toContain("Confirmed variant incompatible");
    expect((await (await fixture("rosa-ceremonial", true, "tul-floral")).save()).error).toBeNull();
  });
  it("does not expose alternate visual presets as per-project choices", async () => {
    const f = await fixture();
    expect((await f.save(0, { palette: "marfil-ciruela", typography: "parisienne-cormorant" })).error?.message).toContain("Release owns visual presets");
    expect((await f.save()).error).toBeNull();
    expect((await f.save(1, { typography: "parisienne-cormorant" })).error?.message).toContain("Release owns visual presets");
  });
  it("keeps approval and CAS stable for administrative metadata and equivalent commercial states", async () => {
    const f = await fixture(); await f.save();
    const first = (await f.event()).data!;
    expect((await service.from("events").update({ runtime_draft_stale: false, runtime_approved_fingerprint: "a".repeat(64),
      runtime_approved_at: new Date().toISOString(), runtime_approved_by: actorId, runtime_approval_policy: "manual" }).eq("id", first.id)).error).toBeNull();
    const before = (await f.event()).data!;
    const project = (await service.from("projects").select("order_id").eq("id", f.projectId).single()).data!;
    expect((await service.from("events").update({ updated_at: new Date().toISOString() }).eq("id", first.id)).error).toBeNull();
    expect((await service.from("project_payments").update({ notes: "Reviewed administrative note", reference: "reference-only" }).eq("project_id", f.projectId)).error).toBeNull();
    expect((await service.from("orders").update({ status: "deposit_paid" }).eq("id", project.order_id)).error).toBeNull();
    expect((await service.from("service_requests").update({ status: "delivered" }).eq("project_id", f.projectId)).error).toBeNull();
    expect((await f.event()).data).toEqual(before);
  });
  it("ignores nonselected media and brief metadata for Rosa, but invalidates selected consent", async () => {
    const f = await fixture();
    expect((await service.rpc("set_internal_project_grant", { p_project_id: f.projectId, p_actor_user_id: actorId,
      p_entitlement: "gallery", p_enabled: true, p_reason: "Authorized nonexecuted gallery fixture" })).error).toBeNull();
    const heroId = crypto.randomUUID();
    for (const [id, intent] of [[heroId, "hero"], [crypto.randomUUID(), "gallery"]]) {
      expect((await service.from("project_assets").insert({ id, project_id: f.projectId,
        storage_path: `${f.projectId}/assets/${id}.png`, filename: "synthetic.png", mime_type: "image/png", byte_size: 100,
        purpose: "invitation", asset_intent: intent, usage_consent_at: new Date().toISOString(), approved_alt: "Synthetic" })).error).toBeNull();
    }
    await f.save(0, { heroAssetId: heroId });
    const before = (await f.event()).data!;
    expect((await service.from("project_assets").update({ filename: "Renamed without changing media" }).eq("id", heroId)).error).toBeNull();
    expect((await service.from("project_assets").update({ approved_alt: "Unselected gallery description" }).eq("project_id", f.projectId).eq("asset_intent", "gallery")).error).toBeNull();
    expect((await service.from("project_briefs").insert({ project_id: f.projectId, definition_id: "brief-v3", definition_version: 3, revision: 1, title: "Unused creative preferences", content: {} })).error).toBeNull();
    expect((await f.event()).data).toEqual(before);
    expect((await service.from("project_assets").update({ purpose: "reference", usage_consent_at: null, asset_intent: null, approved_alt: null }).eq("id", heroId)).error).toBeNull();
    expect((await f.event()).data!.runtime_revision).toBeGreaterThan(before.runtime_revision);
    expect((await f.event()).data!.runtime_draft_stale).toBe(true);
  });
  it("serializes source edits against approval and publication without replacing the public snapshot", async () => {
    const f = await fixture(); await f.save();
    const first = (await f.event()).data!;
    const publicSnapshot = { synthetic: "retained-public-snapshot" };
    await service.from("events").update({ runtime_draft_stale: false, published_runtime: publicSnapshot }).eq("id", first.id);
    const beforeApproval = (await f.event()).data!;
    const [saved, approval] = await Promise.all([
      f.save(1, { heroFocalPoint: "top" }),
      service.from("events").update({ runtime_approved_fingerprint: "a".repeat(64), runtime_approved_at: new Date().toISOString(), runtime_approved_by: actorId, runtime_approval_policy: "manual" })
        .eq("id", first.id).eq("runtime_revision", beforeApproval.runtime_revision).eq("runtime_draft_stale", false).select("id"),
    ]);
    expect(saved.error).toBeNull(); expect(approval.error).toBeNull();
    expect((await f.event()).data).toMatchObject({ runtime_approved_fingerprint: null, published_runtime: publicSnapshot });
    const after = (await f.event()).data!;
    const stalePublish = await service.from("events").update({ published_runtime: { synthetic: "should not publish" } })
      .eq("id", first.id).eq("runtime_revision", beforeApproval.runtime_revision).eq("runtime_draft_stale", false).select("id");
    expect(stalePublish.data).toEqual([]);
    expect((await f.event()).data).toEqual(after);
  });

  it("rejects an own metadata row pointing to a foreign path and unsupported MIME", async () => {
    const f = await fixture();
    const id = crypto.randomUUID();
    expect((await service.from("project_assets").insert({ id, project_id: f.projectId,
      storage_path: `${crypto.randomUUID()}/assets/${id}.png`, filename: "foreign-path.png", mime_type: "image/png", byte_size: 100,
      purpose: "invitation", asset_intent: "hero", usage_consent_at: new Date().toISOString(), approved_alt: "Synthetic" })).error).toBeNull();
    expect((await f.save(0, { heroAssetId: id })).error?.message).toContain("Unauthorized hero asset");
    expect((await service.from("project_assets").update({ storage_path: `${f.projectId}/assets/${id}.png`, mime_type: "image/avif" }).eq("id", id)).error?.message).toContain("intent_mime_check");
    expect((await f.save(0, { heroAssetId: id })).error?.message).toContain("Unauthorized hero asset");
    expect((await service.from("project_assets").update({ storage_path: `projects/${f.projectId}/assets/${id}.gif`, mime_type: "image/gif" }).eq("id", id)).error).toBeNull();
    expect((await f.save(0, { heroAssetId: id })).error).toBeNull();
  });

});

describe.sequential("XV romántico production boundary", () => {
  it("pins only the confirmed matching family/release and rejects forged presets", async () => {
    const f = await fixture("xv-romantico");
    expect((await f.save(0, defaultXvRomanticoSettings())).error).toBeNull();
    expect((await f.save(1, { ...defaultXvRomanticoSettings(), revision: 2, palette: "rosa-malva" })).error).not.toBeNull();
    expect((await f.save(1, { ...defaultRosaSettings(), revision: 2 })).error).not.toBeNull();
    expect((await (await fixture()).save(0, defaultXvRomanticoSettings())).error).not.toBeNull();
    expect((await (await fixture("xv-romantico", false)).save(0, defaultXvRomanticoSettings())).error?.message).toContain("Confirmed scope");
  });
  it("preserves snapshots and isolates transport corrections between projects", async () => {
    const a = await fixture("xv-romantico"); const b = await fixture("xv-romantico");
    expect((await a.save(0, defaultXvRomanticoSettings())).error).toBeNull();
    expect((await b.save(0, defaultXvRomanticoSettings())).error).toBeNull();
    const snapshot = { synthetic: "published-romantico" };
    const id = (await a.event()).data!.id;
    expect((await service.from("events").update({ published_runtime: snapshot, runtime_draft_stale: false }).eq("id", id)).error).toBeNull();
    const beforeB = (await b.event()).data;
    expect((await service.from("events").update({ form_answers: { type: "xv", hasOrganizedTransport: "yes", transportMeetingPoint: "Plaza de prueba" } }).eq("id", id)).error).toBeNull();
    expect((await a.event()).data).toMatchObject({ published_runtime: snapshot, runtime_draft_stale: true });
    expect((await b.event()).data).toEqual(beforeB);
  });
});

describe.sequential("Luz production boundary", () => {
  it("pins the matching recipe, rejects media and preserves published snapshots on changes", async () => {
    const f = await fixture("luz-de-gracia", true, "arco-eucaristico");
    expect((await f.save(0, defaultLuzSettings())).error).toBeNull();
    expect((await f.save(1, { ...defaultLuzSettings(), revision: 2, heroAssetId: crypto.randomUUID() })).error).not.toBeNull();
    expect((await f.save(1, { ...defaultLuzSettings(), revision: 2, palette: "rosa-malva" })).error).not.toBeNull();
    const event = (await f.event()).data!;
    const snapshot = { synthetic: "published-luz" };
    expect((await service.from("events").update({ published_runtime: snapshot, runtime_draft_stale: false }).eq("id", event.id)).error).toBeNull();
    expect((await service.from("events").update({ form_answers: { type: "first-communion", celebrationMoments: "reception", celebrant: "Ana" } }).eq("id", event.id)).error).toBeNull();
    expect((await f.event()).data).toMatchObject({ published_runtime: snapshot, runtime_draft_stale: true });
  });
});

describe.sequential("templates without a pinned database recipe", () => {
  const cuento = () => defaultProductionSettings(productionTemplateForDesign("cuento-de-hadas")!);
  it("confirms a registered template with no migration of its own", async () => {
    const f = await fixture("cuento-de-hadas");
    expect((await f.save(0, cuento())).error).toBeNull();
    expect((await f.save(1, { ...cuento(), revision: 2, heroFocalPoint: "top" })).error).toBeNull();
  });
  it("still requires payment, the ordered design, its variant, stable presets and own media", async () => {
    expect((await (await fixture("cuento-de-hadas", false)).save(0, cuento())).error?.message).toContain("Confirmed scope");
    expect((await (await fixture()).save(0, cuento())).error?.message).toContain("Invalid production settings");
    expect((await (await fixture("cuento-de-hadas", true, "otra-variante")).save(0, cuento())).error?.message).toContain("Confirmed variant");
    const f = await fixture("cuento-de-hadas");
    expect((await f.save(0, defaultRosaSettings())).error?.message).toContain("Invalid production settings");
    expect((await f.save(0, { ...cuento(), extra: true } as never)).error?.message).toContain("Invalid production settings");
    expect((await f.save(0, { ...cuento(), palette: "Azul; drop" } as never)).error?.message).toContain("Invalid production settings");
    expect((await f.save(0, { ...cuento(), heroAssetId: crypto.randomUUID() })).error?.message).toContain("Unauthorized hero asset");
    expect((await f.save(0, cuento())).error).toBeNull();
    expect((await f.save(1, { ...cuento(), revision: 2, palette: "otra" } as never)).error?.message).toContain("Release owns visual presets");
    expect((await f.save(0, cuento())).error?.message).toContain("Production revision conflict");
  });
});
