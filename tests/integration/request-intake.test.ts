import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { serviceClient, anonClient, plainUserClient } from "./helpers";
import { hashOnboardingToken } from "@/lib/onboarding/access";
import { buildCorrectedEventState } from "@/lib/onboarding/correction";
import { getProjectOnboarding } from "@/lib/actions/project-onboarding";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { serviceClient } = await import("./helpers");
  return { createServiceRoleClient: serviceClient };
});
const service = serviceClient();
const token = crypto.randomUUID().replaceAll("-", "").repeat(2);
const hash = hashOnboardingToken(token);
const idempotencyHash = hashOnboardingToken(crypto.randomUUID());
let requestId: string; let packageId: string; let adminId: string; let futureId: string; let projectId: string;
const answers = { type: "xv", xvDisplayName: "Alma", xvDate: "2027-08-15", hasReligiousCeremony: false, receptionVenue: "Salón", receptionAddress: "Dirección", receptionTime: "18:00" };

beforeAll(async () => {
  const pkg = await service.from("packages").insert({ name: "Intake test", slug: `intake-${crypto.randomUUID()}`, price: 99999, capabilities: [] }).select("id").single();
  expect(pkg.error).toBeNull(); packageId = pkg.data!.id;
  const r = await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0,12)}`, idempotency_hash: idempotencyHash, contact_name: "Ana", contact_channel: "email", contact_value: "ana@novi.test", event_type: "xv", consent_at: new Date().toISOString(), source: "integration", catalog_design_id: "cielo-floral", requested_package_id: packageId, requested_addons: ["music", "photo-gallery"] }).select("id").single();
  expect(r.error).toBeNull(); requestId = r.data!.id;
  const users = await service.auth.admin.listUsers({ perPage: 1000 });
  adminId = users.data.users.find((u) => u.app_metadata.role === "admin")!.id;
});

afterAll(async () => {
  if (projectId) {
    const p = await service.from("projects").select("order_id,customer_id").eq("id", projectId).single();
    await service.from("service_requests").update({ project_id: null }).eq("id", requestId);
    await service.from("project_assets").delete().eq("project_id", projectId);
    await service.from("events").delete().eq("project_id", projectId);
    await service.from("project_onboarding_access").delete().eq("project_id", projectId);
    await service.from("project_activity").delete().eq("project_id", projectId);
    await service.from("projects").delete().eq("id", projectId);
    await service.from("orders").delete().eq("id", p.data!.order_id);
    await service.from("customers").delete().eq("id", p.data!.customer_id);
  }
  await service.from("request_intake_assets").delete().eq("request_id", requestId);
  await service.from("request_intakes").delete().eq("request_id", requestId);
  await service.from("service_requests").delete().eq("id", requestId);
  await service.from("packages").delete().eq("id", packageId);
});

describe.sequential("unified request owner and atomic confirmation", () => {
  it("expires and revokes draft access, with cleanup isolated to its own owner", async () => {
    const key = hashOnboardingToken(crypto.randomUUID()); const expiredToken = hashOnboardingToken(crypto.randomUUID());
    const created = await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0,12)}`, idempotency_hash: key, contact_name: "Expiry fixture", contact_channel: "email", contact_value: "expiry@novi.test", event_type: "xv", catalog_design_id: "cielo-floral", consent_at: new Date().toISOString(), source: "integration" }).select("id").single();
    expect(created.error).toBeNull(); const rid = created.data!.id;
    try {
      expect((await service.rpc("begin_request_intake", { p_idempotency_hash: key, p_token_hash: expiredToken })).error).toBeNull();
      await service.from("request_intakes").update({ expires_at: new Date(Date.now()-10000).toISOString(), form_answers: { type: "xv", xvDisplayName: "Saved" } }).eq("request_id", rid);
      expect((await service.rpc("save_request_intake", { p_token_hash: expiredToken, p_revision: 0, p_answers: {}, p_step: "revisar" })).error).not.toBeNull();
      const expired = await service.rpc("claim_expired_request_intakes", { p_request_id: rid });
      expect(expired.error).toBeNull(); expect(expired.data).toEqual([{ request_id: rid, storage_paths: [] }]);
      expect((await service.from("request_intakes").select("status").eq("request_id", rid).single()).data!.status).toBe("revoked");
    } finally {
      await service.from("request_intakes").delete().eq("request_id", rid);
      await service.from("service_requests").delete().eq("id", rid);
    }
  });
  it("keeps public/authenticated callers away from drafts and confirmation RPC", async () => {
    for (const client of [anonClient(), await plainUserClient()]) {
      expect((await client.from("request_intakes").select("*")).data ?? []).toEqual([]);
      expect((await client.rpc("begin_request_intake", { p_idempotency_hash: idempotencyHash, p_token_hash: hash })).error).not.toBeNull();
      expect((await client.rpc("confirm_request_intake", { p_request_id: requestId, p_package_id: packageId, p_event_name: "Alma", p_actor_user_id: adminId, p_grants: [], p_revision: 0, p_event_state: {} })).error).not.toBeNull();
    }
  });
  it("rejects unapproved addon IDs in persistent request intent", async () => {
    expect((await service.from("service_requests").update({ requested_addons: ["giftRegistry"] }).eq("id", requestId)).error).not.toBeNull();
  });
  it("begins idempotently without creating hierarchy or grants", async () => {
    const args = { p_idempotency_hash: idempotencyHash, p_token_hash: hash };
    expect((await service.rpc("begin_request_intake", args)).data).toBe(requestId);
    expect((await service.rpc("begin_request_intake", args)).data).toBe(requestId);
    const d = await service.from("request_intakes").select("future_project_id, revision").eq("request_id", requestId).single();
    futureId = d.data!.future_project_id;
    expect(d.data!.revision).toBe(0);
    expect((await service.from("projects").select("id").eq("id", futureId)).data).toEqual([]);
    expect((await service.from("project_entitlement_grants").select("*").eq("project_id", futureId)).data).toEqual([]);
  });
  it("rejects stale checkpoints without losing stored content", async () => {
    const args = { p_token_hash: hash, p_revision: 0, p_answers: answers, p_step: "assets" };
    expect((await service.rpc("save_request_intake", args)).data).toBe(1);
    expect((await service.rpc("save_request_intake", { ...args, p_answers: {} })).error?.message).toContain("Revision conflict");
  });
  it("reserves contained uploads, limits concurrent principal files and blocks submission while pending", async () => {
    const a = { p_token_hash: hash, p_asset_id: crypto.randomUUID(), p_filename: "principal.png", p_mime: "image/png", p_size: 100, p_alt: "Foto principal de Alma" };
    const reserved = await service.rpc("reserve_request_intake_asset", a);
    expect(reserved.error).toBeNull(); expect(reserved.data).toMatch(new RegExp(`^projects/${futureId}/assets/`));
    expect((await service.rpc("reserve_request_intake_asset", { ...a, p_asset_id: crypto.randomUUID() })).error).not.toBeNull();
    expect((await service.rpc("save_request_intake", { p_token_hash: hash, p_revision: 1, p_answers: answers, p_step: "revisar", p_submit: true })).error?.message).toContain("Upload pending");
    await service.from("request_intake_assets").update({ status: "ready" }).eq("id", a.p_asset_id);
  });
  it("changing commercial intent preserves facts and never grants capabilities", async () => {
    const changed = await service.rpc("save_request_intent", { p_token_hash: hash, p_revision: 1, p_package_id: packageId, p_addons: ["music"] });
    expect(changed.data).toBe(2);
    expect((await service.from("request_intakes").select("form_answers").eq("request_id", requestId).single()).data!.form_answers).toEqual(answers);
    expect((await service.from("project_entitlement_grants").select("*").eq("project_id", futureId)).data).toEqual([]);
    expect((await service.rpc("save_request_intent", { p_token_hash: hash, p_revision: 2, p_package_id: packageId, p_addons: ["music", "photo-gallery"] })).data).toBe(3);
  });
  it("submits idempotently, then admin confirms music only and preserves facts and assets atomically", async () => {
    const submit = { p_token_hash: hash, p_revision: 3, p_answers: answers, p_step: "revisar", p_submit: true };
    expect((await service.rpc("save_request_intake", submit)).data).toBe(4);
    expect((await service.rpc("save_request_intake", submit)).data).toBe(4);
    await service.from("service_requests").update({ status: "qualified" }).eq("id", requestId);
    const confirm = { p_request_id: requestId, p_package_id: packageId, p_event_name: "XV Alma", p_actor_user_id: adminId, p_grants: [{ entitlement: "music", source: "addon" }], p_agreed_total: 123000, p_revision: 4, p_event_state: { ...buildCorrectedEventState({ eventType: "xv", templateKey: null, answers, capabilities: ["music"], eventIdentity: { name: "XV Alma", slug: `evento-${futureId.replaceAll("-", "")}` } }), form_answers: answers } };
    expect((await service.rpc("confirm_request_intake", { ...confirm, p_actor_user_id: crypto.randomUUID() })).error).not.toBeNull();
    const converted = await service.rpc("confirm_request_intake", confirm);
    expect(converted.error).toBeNull(); projectId = converted.data.project_id;
    expect(projectId).toBe(futureId);
    expect((await service.rpc("confirm_request_intake", confirm)).data.existing).toBe(true);
    const privateIntake = await getProjectOnboarding(token);
    expect(privateIntake.success && privateIntake.data).toMatchObject({ entitlements: ["music"], event: { form_answers: answers }, assets: [{ filename: "principal.png", asset_intent: "hero" }] });
    const p = await service.from("projects").select("template_id,order_id").eq("id", projectId).single();
    expect(p.data!.template_id).toBeNull();
    expect((await service.from("events").select("date,time,location,celebrant").eq("project_id", projectId).single()).data).toMatchObject({ date: "2027-08-15", location: "Salón", celebrant: "Alma" });
    expect((await service.from("orders").select("total").eq("id", p.data!.order_id).single()).data!.total).toBe(123000);
    expect((await service.from("request_intakes").select("form_answers,status").eq("request_id", requestId).single()).data).toEqual({ form_answers: {}, status: "promoted" });
    expect((await service.from("request_intake_assets").select("*").eq("request_id", requestId)).data).toEqual([]);
  });
});
