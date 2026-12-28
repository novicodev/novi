import { syntheticAstroOrder as buildOrderSnapshot } from "../helpers/commercial-fixtures";
import { CommercialAddonSelectionSchema } from "@/lib/commercial/addons";
import { afterAll, afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";
import { serviceClient, anonClient, plainUserClient } from "./helpers";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { serviceClient } = await import("./helpers");
  return { createServiceRoleClient: serviceClient };
});
import { loadProjectCommercialAccess } from "@/lib/commercial/project-access";
import { completeProjectOnboarding, deleteProjectOnboardingAsset, getProjectOnboarding, saveProjectOnboardingCheckpoint, uploadProjectOnboardingAsset } from "@/lib/actions/project-onboarding";
import { deleteRecoverableAsset, promoteHeroAsset, uploadRecoverableAsset } from "@/lib/storage/project-asset-recovery";
import { hashOnboardingToken } from "@/lib/onboarding/access";

const service = serviceClient();
const token = crypto.randomUUID().replaceAll("-", "").repeat(2);
let requestId: string;
let projectId: string;
let orderId: string;
let customerId: string;
let packageId: string;
let actorId: string;

beforeAll(async () => {
  const pkg = await service.from("packages").insert({ name: `Production test ${crypto.randomUUID()}`, slug: `production-test-${crypto.randomUUID()}`, price: 100, capabilities: [] }).select("id").single();
  expect(pkg.error).toBeNull(); packageId = pkg.data!.id;
  const request = await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`, idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "Ana prueba", contact_channel: "email", contact_value: "production@novi.test", event_type: "xv", consent_at: new Date().toISOString(), source: "integration", status: "qualified", catalog_design_id: "rosa-ceremonial" }).select("id,updated_at").single();
  expect(request.error).toBeNull(); requestId = request.data!.id;
  const admin = await service.auth.admin.listUsers({ perPage: 1000 });
  const actor = admin.data.users.find((user) => user.app_metadata?.role === "admin");
  if (!actor) throw new Error("Seed local admin before this suite");
  actorId = actor.id;
  const converted = await service.rpc("confirm_base_invitation_request", { p_request_id: requestId, p_event_name: "XV Ana", p_catalog_design_id: "rosa-ceremonial", p_actor_user_id: actor.id,
    p_total: 100, p_deposit: 100, p_confirmed_addons: ["music", "novi-rsvp"], p_commercial_snapshot: buildOrderSnapshot({ eventName: "XV Ana", catalogDesignId: "rosa-ceremonial", confirmedAddonIds: CommercialAddonSelectionSchema.parse(["music", "novi-rsvp"]), agreedTotal: 100, adjustmentReason: "Fixture comercial" }), p_expected_updated_at: request.data!.updated_at });
  expect(converted.error).toBeNull(); projectId = converted.data.project_id;
  const project = await service.from("projects").select("order_id, customer_id").eq("id", projectId).single();
  orderId = project.data!.order_id; customerId = project.data!.customer_id;
  const order = await service.from("orders").select("updated_at").eq("id", orderId).single();
  const activated = await service.rpc("activate_paid_onboarding", { p_project_id: projectId, p_expected_updated_at: order.data!.updated_at, p_token_hash: hashOnboardingToken(token), p_actor_user_id: actorId, p_exception_reason: "Excepción explícita del fixture de integración" });
  expect(activated.error).toBeNull();

});

afterAll(async () => {
  if (requestId) await service.from("service_requests").delete().eq("id", requestId);
  if (projectId) {
    const operations = await service.from("project_asset_operations").select("metadata").eq("project_id", projectId);
    const paths = operations.data?.map((op) => op.metadata.storage_path) ?? [];
    if (paths.length) await service.storage.from("project-assets").remove(paths);
    await service.from("project_onboarding_access").delete().eq("project_id", projectId);
    await service.from("events").delete().eq("project_id", projectId);
    await service.from("project_activity").delete().eq("project_id", projectId);
    await service.from("projects").delete().eq("id", projectId);
  }
  if (orderId) await service.from("orders").delete().eq("id", orderId);
  if (customerId) await service.from("customers").delete().eq("id", customerId);
  if (packageId) await service.from("packages").delete().eq("id", packageId);
});

describe.sequential("standardized onboarding against local database", () => {
  it("refuses retired issuance for an older project without confirmation", async () => {
    const olderOrder = await service.from("orders").insert({ customer_id: customerId, package_id: packageId, total: 100 }).select("id").single();
    expect(olderOrder.error).toBeNull();
    const created = await service.from("projects").insert({ customer_id: customerId, order_id: olderOrder.data!.id, package_id: packageId, template_id: null, project_mode: "shared-runtime", onboarding_flow: "legacy", slug: `older-production-${crypto.randomUUID()}` }).select("id").single();
    expect(created.error).toBeNull();
    const olderId = created.data!.id;
    try {
      const args = { p_project_id: olderId, p_catalog_design_id: "rosa-ceremonial", p_token_hash: hashOnboardingToken(crypto.randomUUID()), p_actor_user_id: actorId };
      expect((await service.rpc("issue_catalog_onboarding_access", args)).error).not.toBeNull();
      expect((await service.from("projects").select("template_id, onboarding_flow, catalog_design_id").eq("id", olderId).single()).data).toEqual({ template_id: null, onboarding_flow: "legacy", catalog_design_id: null });
      expect((await service.rpc("issue_catalog_onboarding_access", { ...args, p_token_hash: hashOnboardingToken(crypto.randomUUID()) })).error).not.toBeNull();
      expect((await service.from("project_onboarding_access").select("token_hash").eq("project_id", olderId)).data).toEqual([]);
    } finally {
      await service.from("project_onboarding_access").delete().eq("project_id", olderId);
      await service.from("projects").delete().eq("id", olderId);
      await service.from("orders").delete().eq("id", olderOrder.data!.id);
    }
  });
  it("preserves the stable commercial design separately from the legacy template", async () => {
    const project = await service.from("projects").select("catalog_design_id, template_id, project_mode, onboarding_flow").eq("id", projectId).single();
    expect(project.data).toEqual({ catalog_design_id: "rosa-ceremonial", template_id: null, project_mode: "shared-runtime", onboarding_flow: "catalog-production-v1" });
    const changed = await service.from("projects").update({ catalog_design_id: "cielo-de-ensueno" }).eq("id", projectId);
    expect(changed.error?.message).toContain("Catalog selection is fixed");
  });
  it("combines base and persisted grants for the returned client context", async () => {
    const commercial = await loadProjectCommercialAccess(service, projectId);
    expect(commercial.entitlements).toEqual(["noviRsvp", "guestManagement", "music"]);
    const loaded = await getProjectOnboarding(token);
    expect(loaded.success && loaded.data).toMatchObject({ production: true, catalogDesignId: "rosa-ceremonial", capabilities: expect.arrayContaining(["music", "noviRsvp"]) });
  });
  it("keeps grants and the commercial conversion RPC private", async () => {
    for (const client of [anonClient(), await plainUserClient()]) {
      const read = await client.from("project_entitlement_grants").select("*");
      expect(read.data ?? []).toEqual([]);
      const awarded = await client.from("project_entitlement_grants").insert({ project_id: projectId, entitlement: "gallery", source: "addon" });
      expect(awarded.error).not.toBeNull();
      const convert = await client.rpc("convert_catalog_request_to_project", { p_request_id: requestId, p_package_id: packageId, p_event_name: "Forge", p_token_hash: "a".repeat(64), p_actor_user_id: crypto.randomUUID(), p_catalog_design_id: "rosa-ceremonial" });
      expect(convert.error).not.toBeNull();
    }
  });
  it("rejects visual brief writes and missing mandatory event facts", async () => {
    expect(await saveProjectOnboardingCheckpoint({ token, expectedRevision: 0, currentStep: "revisar", brief: { world: "jardin_encantado" } })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(await completeProjectOnboarding({ token, expectedRevision: 0 })).toMatchObject({ success: false, code: "INCOMPLETE" });
  });
  it("enforces gallery grants, image descriptions, consent and a singleton principal photo", async () => {
    const upload = (intent: string, consent = true) => {
      const data = new FormData();
      data.set("operationId", crypto.randomUUID());
      data.set("token", token); data.set("purpose", "invitation"); data.set("assetIntent", intent); data.set("approvedAlt", "Imagen de prueba");
      if (consent) data.set("usageConsent", "true");
      if (intent === "gallery") data.set("displayOrder", "0");
      data.set("file", new File([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cLp8AAAAASUVORK5CYII=", "base64")], "fixture.png", { type: "image/png" }));
      return data;
    };
    expect(await uploadProjectOnboardingAsset(upload("gallery"))).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(await uploadProjectOnboardingAsset(upload("hero", false))).toMatchObject({ success: false, code: "INVALID_CLASSIFICATION" });
    const hero = await uploadProjectOnboardingAsset(upload("hero"));
    expect(hero.success).toBe(true);
    if (!hero.success) throw new Error(hero.error);
    try {
      const asset = await service.from("project_assets").select("asset_intent, approved_alt, usage_consent_at").eq("id", hero.data.id).single();
      expect(asset.data).toMatchObject({ asset_intent: "hero", approved_alt: "Imagen de prueba", usage_consent_at: expect.any(String) });
    } finally {
      expect(await deleteProjectOnboardingAsset({ token, assetId: hero.data.id })).toMatchObject({ success: true });
    }
  });
  describe("main photo replacement", () => {
    const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cLp8AAAAASUVORK5CYII=", "base64");
    const hero = (operationId = crypto.randomUUID()) => {
      const data = new FormData();
      for (const [key, value] of Object.entries({ operationId, token, purpose: "invitation", assetIntent: "hero", usageConsent: "true" })) data.set(key, value);
      data.set("file", new File([bytes], "hero.png", { type: "image/png" }));
      return data;
    };
    const stored = async () => (await service.from("project_assets").select("id,storage_path,asset_intent,approved_alt").eq("project_id", projectId).eq("purpose", "invitation").order("created_at")).data!;
    const unfinished = async () => (await service.from("project_asset_operations").select("id").eq("project_id", projectId).in("state", ["pending", "deleting"])).data!;
    const reservePending = async (createdAt: string) => {
      const id = crypto.randomUUID();
      const reserved = await service.rpc("reserve_project_asset_upload", { p_id: id, p_project_id: projectId, p_fingerprint: id, p_limit: null, p_metadata: { id, project_id: projectId, storage_path: `projects/${projectId}/assets/${id}.png`, filename: "stuck.png", mime_type: "image/png", byte_size: 1, purpose: "invitation", usage_consent_at: createdAt, asset_intent: "hero", approved_alt: "Pendiente" } });
      expect(reserved.error).toBeNull();
      expect((await service.from("project_asset_operations").update({ created_at: createdAt }).eq("id", id)).error).toBeNull();
      return id;
    };
    afterEach(async () => { for (const id of [...(await stored()), ...(await unfinished())].map((row) => row.id)) await deleteRecoverableAsset(service, projectId, id); });

    it("swaps the photo, removes the old file and writes its description", async () => {
      expect(await uploadProjectOnboardingAsset(hero())).toMatchObject({ success: true });
      const [first] = await stored();
      const second = hero();
      expect(await uploadProjectOnboardingAsset(second)).toMatchObject({ success: true });
      expect(await uploadProjectOnboardingAsset(second)).toMatchObject({ success: true }); // lost reply
      expect(await stored()).toEqual([expect.objectContaining({ id: second.get("operationId"), asset_intent: "hero", approved_alt: expect.stringContaining("oto principal de la invitación") })]);
      expect((await service.storage.from("project-assets").download(first.storage_path)).error).not.toBeNull();
      const loaded = await getProjectOnboarding(token);
      const link = loaded.success && (loaded.data.assets as { preview_url: string }[])[0].preview_url;
      expect(Buffer.from(await (await fetch(String(link))).arrayBuffer())).toEqual(bytes);
    });
    it("keeps the previous photo when the swap fails and leaves nothing pending", async () => {
      expect(await uploadProjectOnboardingAsset(hero())).toMatchObject({ success: true });
      const before = await stored();
      const next = hero();
      const uploaded = await uploadRecoverableAsset(service, { id: String(next.get("operationId")), project_id: projectId, storage_path: `projects/${projectId}/assets/${next.get("operationId")}.png`, filename: "next.png", mime_type: "image/png", byte_size: bytes.length, purpose: "invitation", usage_consent_at: new Date().toISOString() }, bytes);
      expect(uploaded.success).toBe(true);
      // The database rejects the new description, after the old photo already stepped down in the same statement.
      expect(await promoteHeroAsset(service, projectId, String(next.get("operationId")), "rejected.jpg")).toMatchObject({ success: false });
      expect(await stored()).toEqual(before);
      expect(await unfinished()).toEqual([]);
    });
    it("clears stalled attempts so they stop using up the limit, but not one in progress", async () => {
      for (let index = 0; index < 4; index += 1) await reservePending("2026-01-01T00:00:00Z");
      const active = await reservePending(new Date().toISOString());
      expect(await uploadProjectOnboardingAsset(hero())).toMatchObject({ success: true });
      expect(await unfinished()).toEqual([{ id: active }]);
    });
    it("replaces the main photo when the project is already at the limit", async () => {
      expect(await uploadProjectOnboardingAsset(hero())).toMatchObject({ success: true });
      for (let index = 0; index < 4; index += 1) {
        const id = crypto.randomUUID();
        expect(await uploadRecoverableAsset(service, { id, project_id: projectId, storage_path: `projects/${projectId}/assets/${id}.png`, filename: "extra.png", mime_type: "image/png", byte_size: bytes.length, purpose: "invitation", usage_consent_at: new Date().toISOString() }, bytes)).toMatchObject({ success: true });
      }
      expect(await uploadProjectOnboardingAsset(hero())).toMatchObject({ success: true });
      expect(await stored()).toHaveLength(5);
    });
  });
  it("rechecks gallery grants before deleting historical metadata or Storage", async () => {
    await service.from("project_entitlement_grants").insert({ project_id: projectId,entitlement: "gallery",source: "manual-grant" });
    const asset = await service.from("project_assets").insert({ project_id: projectId,storage_path: `projects/${projectId}/assets/retained-gallery.jpg`,filename: "retained-gallery.jpg",mime_type: "image/jpeg",byte_size: 1,purpose: "invitation",usage_consent_at: new Date().toISOString(),asset_intent: "gallery",approved_alt: "Foto histórica",display_order: 0 }).select("id").single();
    expect(asset.error).toBeNull();
    await service.from("project_entitlement_grants").delete().eq("project_id",projectId).eq("entitlement","gallery");
    expect(await deleteProjectOnboardingAsset({ token,assetId: asset.data!.id })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect((await service.from("project_assets").select("id").eq("id",asset.data!.id)).data).toHaveLength(1);
    await service.from("project_assets").delete().eq("id",asset.data!.id);
  });
  it("revalidates revoked access for retries of a durable pending upload and delete", async () => {
    const id = crypto.randomUUID();
    const form = new FormData();
    form.set("operationId", id); form.set("token", token); form.set("purpose", "invitation");
    form.set("usageConsent", "true"); form.set("assetIntent", "hero"); form.set("approvedAlt", "Synthetic pending portrait");
    const bytes = Buffer.from("synthetic pending recovery fixture");
    form.set("file", new File([bytes], "pending.png", { type: "image/png" }));
    // Reserve with a known path but no Storage mutation, representing a lost first reply.
    const path = `projects/${projectId}/assets/${id}.png`;
    const reservation = await service.rpc("reserve_project_asset_upload", { p_id: id, p_project_id: projectId,
      p_metadata: { id, project_id: projectId, storage_path: path, filename: "pending.png", mime_type: "image/png", byte_size: bytes.length, purpose: "invitation", usage_consent_at: new Date().toISOString(), asset_intent: "hero", approved_alt: "Synthetic pending portrait" }, p_fingerprint: "synthetic-pending", p_limit: null });
    expect(reservation.error).toBeNull();
    expect((await service.from("project_onboarding_access").update({ status: "revoked" }).eq("project_id", projectId)).error).toBeNull();
    try {
      expect(await uploadProjectOnboardingAsset(form)).toMatchObject({ success: false, code: "NOT_FOUND" });
      expect(await deleteProjectOnboardingAsset({ token, assetId: id })).toMatchObject({ success: false, code: "NOT_FOUND" });
      expect((await service.from("project_asset_operations").select("state").eq("id", id).single()).data?.state).toBe("pending");
      expect((await service.storage.from("project-assets").download(path)).error).not.toBeNull();
    } finally {
      await service.from("project_onboarding_access").update({ status: "active" }).eq("project_id", projectId);
      expect(await deleteProjectOnboardingAsset({ token, assetId: id })).toMatchObject({ success: true });
    }
  });
  it("saves structured sections, rejects stale revisions, and completes without any brief", async () => {
    // The photo tests above use up this token's requests per minute; start a new window.
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 61_000 });
    onTestFinished(() => { vi.useRealTimers(); });
    const data = await saveProjectOnboardingCheckpoint({ token, expectedRevision: 0, sectionId: "xv-essentials", currentStep: "xv-celebration", answers: { xvDisplayName: "Ana", xvDate: "2026-12-12" } });
    expect(data).toEqual({ success: true, data: { revision: 1 } });
    expect(await saveProjectOnboardingCheckpoint({ token, expectedRevision: 0, currentStep: "revisar" })).toMatchObject({ success: false, code: "REVISION_CONFLICT" });
    expect(await saveProjectOnboardingCheckpoint({ token, expectedRevision: 1, sectionId: "xv-celebration", currentStep: "xv-content", answers: { hasReligiousCeremony: "no", receptionVenue: "Salón", receptionAddress: "Calle 1", receptionTime: "18:00" } })).toMatchObject({ success: true });
    expect(await saveProjectOnboardingCheckpoint({ token, expectedRevision: 2, sectionId: "xv-content", currentStep: "xv-guests", answers: { xvWelcome: "Te esperamos", xvMusicInfo: "Mi canción" } })).toMatchObject({ success: true });
    expect(await saveProjectOnboardingCheckpoint({ token, expectedRevision: 3, sectionId: "xv-guests", currentStep: "assets", answers: { xvRsvpDeadline: "2026-12-01" } })).toMatchObject({ success: true });
    const brief = await service.from("project_briefs").select("project_id").eq("project_id", projectId);
    expect(brief.error).toBeNull();
    expect(brief.data).toEqual([]);
    expect(await completeProjectOnboarding({ token, expectedRevision: 4 })).toMatchObject({ success: true });
  });
});
