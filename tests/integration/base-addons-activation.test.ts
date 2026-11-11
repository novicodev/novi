import { syntheticAstroOrder as buildOrderSnapshot } from "../helpers/commercial-fixtures";
import { CommercialAddonSelectionSchema } from "@/lib/commercial/addons";
import { beforeAll, describe, expect, it } from "vitest";
import { serviceClient, anonClient, plainUserClient } from "./helpers";
import { hashOnboardingToken } from "@/lib/onboarding/access";

const service = serviceClient();
let actorId: string;
beforeAll(async () => {
  const users = await service.auth.admin.listUsers({ perPage: 1000 });
  actorId = users.data.users.find((user) => user.app_metadata.role === "admin")!.id;
});

async function confirmed(addons: string[] = [], total = 100000, deposit: number | null = 40000) {
  const request = await service.from("service_requests").insert({
    public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
    idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "Activation fixture",
    contact_channel: "email", contact_value: "activation@novi.test", event_type: "xv",
    consent_at: new Date().toISOString(), source: "integration", status: "qualified",
    catalog_design_id: "cielo-floral", requested_addons: ["music", "animated-envelope"],
  }).select("id,updated_at").single();
  expect(request.error).toBeNull();
  const converted = await service.rpc("confirm_base_invitation_request", {
    p_request_id: request.data!.id, p_event_name: "XV fixture", p_catalog_design_id: "cielo-floral",
    p_total: total, p_deposit: deposit ?? total, p_confirmed_addons: addons,
    p_commercial_snapshot: total === null ? null : buildOrderSnapshot({ eventName: "XV fixture", catalogDesignId: "cielo-floral", confirmedAddonIds: CommercialAddonSelectionSchema.parse(addons), agreedTotal: total, adjustmentReason: "Fixture comercial", paymentMode: deposit === null ? "full" : "custom", customDeposit: deposit }),
    p_expected_updated_at: request.data!.updated_at, p_actor_user_id: actorId,
  });
  expect(converted.error).toBeNull();
  const projectId = converted.data.project_id as string;
  const project = await service.from("projects").select("order_id,package_id,template_id,project_mode").eq("id", projectId).single();
  expect(project.data).toMatchObject({ package_id: null, template_id: null, project_mode: "shared-runtime" });
  const order = await service.from("orders").select("updated_at,confirmed_addons").eq("id", project.data!.order_id).single();
  expect(order.data?.confirmed_addons).toEqual(addons);
  return { requestId: request.data!.id,requestRevision: request.data!.updated_at,projectId, orderId: project.data!.order_id, revision: order.data!.updated_at,
    activate: (exception?: string) => service.rpc("activate_paid_onboarding", {
      p_project_id: projectId, p_expected_updated_at: order.data!.updated_at,
      p_token_hash: hashOnboardingToken(crypto.randomUUID()), p_actor_user_id: actorId,
      p_exception_reason: exception ?? null,
    }) };
}
async function payment(projectId: string, amount: number) {
  const result = await service.from("project_payments").insert({ project_id: projectId, amount,
    payment_type: "deposit", method: "other", status: "confirmed", paid_at: new Date().toISOString(),
    source: "gateway", provider: "local-fixture", external_id: crypto.randomUUID(),
  }).select("id").single();
  expect(result.error).toBeNull(); return result.data!.id;
}

describe.sequential("paid administrative activation", () => {
  it("confirms deliberately different scope without grants or private access", async () => {
    const fixture = await confirmed([]);
    expect((await service.from("project_entitlement_grants").select("*").eq("project_id", fixture.projectId)).data).toEqual([]);
    expect((await service.from("project_onboarding_access").select("*").eq("project_id", fixture.projectId)).data).toEqual([]);
    expect((await fixture.activate()).error?.message).toContain("Insufficient confirmed payment");
    expect((await service.rpc("issue_catalog_onboarding_access", { p_project_id: fixture.projectId, p_catalog_design_id: "cielo-floral", p_token_hash: "a".repeat(64), p_actor_user_id: actorId })).error).not.toBeNull();
  });
  it("rejects a different scope on duplicate confirmation but accepts the identical reviewed conversion", async () => {
    const fixture = await confirmed([]);
    const params = { p_request_id: fixture.requestId,p_event_name: "XV fixture",p_catalog_design_id: "cielo-floral",
      p_total: 100000,p_deposit: 40000,p_confirmed_addons: [],
      p_commercial_snapshot: buildOrderSnapshot({ eventName: "XV fixture", catalogDesignId: "cielo-floral", confirmedAddonIds: [], agreedTotal: 100000, adjustmentReason: "Fixture comercial", paymentMode: "custom", customDeposit: 40000 }),p_expected_updated_at: fixture.requestRevision,p_actor_user_id: actorId };
    const same = await service.rpc("confirm_base_invitation_request",params);
    expect(same.error).toBeNull();
    expect(same.data).toMatchObject({ existing: true,project_id: fixture.projectId });
    const changed = await service.rpc("confirm_base_invitation_request",{ ...params,p_confirmed_addons: ["music"] });
    expect(changed.error?.message).toContain("Commercial revision conflict");
  });
  it("accepts an agreed deposit, is idempotent under concurrent activation and grants only final addons", async () => {
    const fixture = await confirmed(["music", "novi-rsvp"]);
    await payment(fixture.projectId, 39999);
    expect((await fixture.activate()).error).not.toBeNull();
    await payment(fixture.projectId, 1);
    const results = await Promise.all([fixture.activate(), fixture.activate()]);
    expect(results.map((result) => result.error)).toEqual([null, null]);
    expect(results.map((result) => result.data.existing).sort()).toEqual([false, true]);
    expect((await service.from("project_entitlement_grants").select("entitlement").eq("project_id", fixture.projectId)).data?.map((grant) => grant.entitlement).sort()).toEqual(["guestManagement", "music", "noviRsvp"]);
    expect((await service.from("project_onboarding_access").select("id").eq("project_id", fixture.projectId)).data).toHaveLength(1);
    expect((await service.from("orders").select("status").eq("id", fixture.orderId).single()).data?.status).toBe("deposit_paid");
  });
  it("requires total when no deposit was agreed", async () => {
    const fixture = await confirmed([], 100000, null);
    await payment(fixture.projectId, 40000);
    expect((await fixture.activate()).error).not.toBeNull();
    await payment(fixture.projectId, 60000);
    expect((await fixture.activate()).error).toBeNull();
  });
  it("audits a justified exception with actor and blocks a short reason", async () => {
    const fixture = await confirmed(["animated-envelope"]);
    expect((await fixture.activate("ok")).error).not.toBeNull();
    expect((await fixture.activate("Cliente autorizado por convenio comercial")).error).toBeNull();
    const activity = await service.from("project_activity").select("actor_user_id,metadata").eq("project_id", fixture.projectId).eq("event_type", "onboarding_payment_exception");
    expect(activity.data).toHaveLength(1);
    expect(activity.data![0]).toMatchObject({ actor_user_id: actorId, metadata: { reason: "Cliente autorizado por convenio comercial", at: expect.any(String) } });
  });
  it("payment corrections block readiness and token rotation until regularized", async () => {
    const fixture = await confirmed([]);
    const id = await payment(fixture.projectId, 40000);
    expect((await fixture.activate()).error).toBeNull();
    expect((await service.from("project_payments").update({ status: "refunded" }).eq("id", id)).error).toBeNull();
    expect((await service.rpc("onboarding_commercial_ready", { p_project_id: fixture.projectId })).data).toBe(false);
    expect((await service.from("project_onboarding_access").update({ token_hash: "b".repeat(64), revision: 1 }).eq("project_id", fixture.projectId)).error).not.toBeNull();
    await payment(fixture.projectId, 40000);
    expect((await service.rpc("onboarding_commercial_ready", { p_project_id: fixture.projectId })).data).toBe(true);
  });
  it("blocks reopening after refund, permits revocation and restores readiness without changing tokens or grants", async () => {
    const fixture = await confirmed(["novi-rsvp"]);
    const id = await payment(fixture.projectId, 40000);
    expect((await fixture.activate()).error).toBeNull();
    const access = () => service.from("project_onboarding_access").select("status,revision,token_hash").eq("project_id", fixture.projectId).single();
    const grants = () => service.from("project_entitlement_grants").select("entitlement,source").eq("project_id", fixture.projectId).order("entitlement");
    const before = (await access()).data!;
    const granted = (await grants()).data;
    expect((await service.from("project_onboarding_access").update({ status: "completed", revision: before.revision + 1 }).eq("project_id", fixture.projectId)).error).toBeNull();
    expect((await service.from("project_payments").update({ status: "refunded" }).eq("id", id)).error).toBeNull();
    const revision = before.revision + 2;
    expect((await service.from("project_onboarding_access").update({ status: "active", revision }).eq("project_id", fixture.projectId)).error?.message).toContain("Confirmed scope and payment required");
    expect((await service.from("project_onboarding_access").update({ token_hash: "b".repeat(64), status: "active", revision }).eq("project_id", fixture.projectId)).error?.message).toContain("Confirmed scope and payment required");
    expect((await access()).data).toEqual({ status: "completed", revision: before.revision + 1, token_hash: before.token_hash });
    expect((await service.from("project_onboarding_access").update({ status: "revoked", revision }).eq("project_id", fixture.projectId)).error).toBeNull();
    const revoked = (await access()).data;
    await payment(fixture.projectId, 40000);
    expect((await service.rpc("onboarding_commercial_ready", { p_project_id: fixture.projectId })).data).toBe(true);
    expect((await access()).data).toEqual(revoked);
    expect((await grants()).data).toEqual(granted);
  });
  it("rejects stale commercial revisions, unapproved addons and unprivileged callers", async () => {
    const fixture = await confirmed([]);
    await payment(fixture.projectId, 40000);
    await service.from("orders").update({ total: 120000 }).eq("id", fixture.orderId);
    expect((await fixture.activate()).error?.message).toContain("Commercial revision conflict");
    expect((await service.from("orders").update({ confirmed_addons: ["giftRegistry"] }).eq("id", fixture.orderId)).error).not.toBeNull();
    for (const client of [anonClient(), await plainUserClient()]) {
      expect((await client.rpc("activate_paid_onboarding", { p_project_id: fixture.projectId, p_expected_updated_at: fixture.revision, p_token_hash: "c".repeat(64), p_actor_user_id: actorId })).error).not.toBeNull();
      expect((await client.from("project_entitlement_grants").insert({ project_id: fixture.projectId, entitlement: "music", source: "addon" })).error).not.toBeNull();
    }
    expect((await service.rpc("begin_request_intake", { p_idempotency_hash: "d".repeat(64), p_token_hash: "e".repeat(64) })).error).not.toBeNull();
  });
  it("suspends private guest operations after refund while retaining contracted grants", async () => {
    const fixture = await confirmed(["novi-rsvp"]);
    const id = await payment(fixture.projectId,40000);
    expect((await fixture.activate()).error).toBeNull();
    const project = await service.from("projects").select("slug").eq("id",fixture.projectId).single();
    const permission = () => service.rpc("private_guest_management_allowed",{ p_slug: project.data!.slug });
    expect((await permission()).data).toBe(true);
    await service.from("project_payments").update({ status: "refunded" }).eq("id",id);
    expect((await permission()).data).toBe(false);
    expect((await service.rpc("guest_management_allowed",{ p_slug: project.data!.slug })).data).toBe(true);
  });
  it("cannot forge a legacy exemption or an unaudited exception", async () => {
    const fixture = await confirmed([]);
    expect((await service.from("project_activity").insert({ project_id: fixture.projectId,
      actor_user_id: null, actor_kind: "system", event_type: "onboarding_access_preexisting" })).error).not.toBeNull();
    expect((await service.from("orders").update({ onboarding_payment_exception_reason: "Unregistered actor bypass" }).eq("id",fixture.orderId)).error).not.toBeNull();
    expect((await service.from("orders").update({ confirmed_addons: ["music","music"] }).eq("id",fixture.orderId)).error).not.toBeNull();
    expect((await fixture.activate()).error).not.toBeNull();
  });
  it("serializes a payment correction racing with activation", async () => {
    const fixture = await confirmed([]);
    const id = await payment(fixture.projectId,40000);
    const [activation, correction] = await Promise.all([fixture.activate(), service.from("project_payments").update({ status: "refunded" }).eq("id",id)]);
    expect(correction.error).toBeNull();
    if (activation.error) expect(activation.error.message).toContain("Insufficient confirmed payment");
    expect((await service.rpc("onboarding_commercial_ready", { p_project_id: fixture.projectId })).data).toBe(false);
  });
  it("audits internal grants and checks guest dependency and channel conflicts", async () => {
    const fixture = await confirmed([]);
    const grant = (entitlement: string, enabled = true) => service.rpc("set_internal_project_grant", {
      p_project_id: fixture.projectId, p_entitlement: entitlement, p_enabled: enabled,
      p_reason: "Operational grant reviewed by admin", p_actor_user_id: actorId });
    expect((await grant("guestManagement")).error).not.toBeNull();
    expect((await grant("noviRsvp")).error).toBeNull();
    expect((await grant("guestManagement")).error).toBeNull();
    expect((await grant("whatsappRsvp")).error).not.toBeNull();
    expect((await grant("noviRsvp",false)).error).not.toBeNull();
    const activity = await service.from("project_activity").select("actor_user_id,metadata").eq("project_id",fixture.projectId).eq("event_type","internal_entitlement_changed");
    expect(activity.data).toHaveLength(2);
    expect(activity.data![0]).toMatchObject({ actor_user_id: actorId, metadata: { reason: "Operational grant reviewed by admin" } });
  });

});
