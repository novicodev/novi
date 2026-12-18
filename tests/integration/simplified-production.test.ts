import { beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => ({ createServiceRoleClient: (await import("./helpers")).serviceClient }));
vi.mock("@/lib/auth/authorization", async () => ({ getAuthorizedClient: async () => (await import("./helpers")).adminClient() }));
import { adminClient, anonClient, serviceClient } from "./helpers";
import { seedHistoricalClosure } from "../helpers/historical-closure";
import { historicalOrder as buildOrderSnapshot } from "../helpers/commercial-fixtures";
import { defaultRosaSettings } from "@/invitations/runtime/productionSettings";
import { rosaFixtureInput } from "@/invitations/templates/rosa-ceremonial/v1/fixtures";
import { hashOnboardingToken } from "@/lib/onboarding/access";
import { publishInvitationDraft, saveInvitationDraft } from "@/invitations/production/actions";

const service = serviceClient();
let actorId: string;
beforeAll(async () => { actorId = (await (await adminClient()).auth.getUser()).data.user!.id; });

async function rosaProject(orderDesign = "rosa-ceremonial") {
  const request = await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
    idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "Synthetic simplified production",
    contact_channel: "email", contact_value: "simplified@novi.test", event_type: "xv", consent_at: new Date().toISOString(),
    source: "integration", status: "qualified", catalog_design_id: "rosa-ceremonial" }).select("id,updated_at").single();
  expect(request.error).toBeNull();
  const snapshot = buildOrderSnapshot({ eventName: "Synthetic XV", catalogDesignId: orderDesign as "rosa-ceremonial", confirmedAddonIds: [], paymentMode: "full" });
  const seeded = await seedHistoricalClosure(service, { requestId: request.data!.id, eventName: "Synthetic XV", design: "rosa-ceremonial",
    total: snapshot.agreedTotal, deposit: snapshot.payment.amount, addons: [], snapshot, actorId, expectedUpdatedAt: request.data!.updated_at });
  const projectId = seeded.data.project_id as string;
  const payment = await service.from("project_payments").insert({ project_id: projectId, amount: snapshot.agreedTotal,
    payment_type: "deposit", method: "other", status: "confirmed", paid_at: new Date().toISOString(),
    source: "gateway", provider: "local-fixture", external_id: crypto.randomUUID() });
  expect(payment.error).toBeNull();
  if (orderDesign === "rosa-ceremonial") {
    expect((await service.rpc("save_project_production_settings", { p_project_id: projectId, p_actor_user_id: actorId,
      p_expected_revision: 0, p_settings: defaultRosaSettings() })).error).toBeNull();
  } else {
    // The settings RPC already refuses a recipe that contradicts the order; force
    // the drift directly so the action's own order check is what is exercised.
    expect((await service.from("projects").update({ production_settings: defaultRosaSettings() }).eq("id", projectId)).error).toBeNull();
  }
  expect((await service.from("events").update({ form_answers: rosaFixtureInput().correctedAnswers }).eq("project_id", projectId)).error).toBeNull();
  const projectSlug = (await service.from("projects").select("slug").eq("id", projectId).single()).data!.slug as string;
  const event = async () => (await service.from("events")
    .select("id,runtime_revision,runtime_draft,runtime_draft_stale,published_runtime,status,form_answers")
    .eq("project_id", projectId).single()).data!;
  const publicRow = async () => (await anonClient().from("published_invitations").select("slug,published_runtime").eq("slug", projectSlug).maybeSingle()).data;
  return { projectId, event, publicRow };
}

describe.sequential("simplified production: save draft → publish previewed revision", () => {
  it("saves privately, publishes only the previewed fresh revision, and keeps the public snapshot until publishing", async () => {
    const f = await rosaProject();

    const saved = await saveInvitationDraft(f.projectId);
    expect(saved).toMatchObject({ success: true, data: { release: "rosa-ceremonial@1" } });
    if (!saved.success) return;
    let row = await f.event();
    expect(row).toMatchObject({ runtime_revision: saved.data.revision, runtime_draft_stale: false, published_runtime: null });
    expect(row.status).not.toBe("published");
    expect(await f.publicRow()).toBeNull();

    expect(await publishInvitationDraft(f.projectId, saved.data.revision - 1)).toMatchObject({ success: false, code: "CONFLICT" });
    expect((await f.event()).published_runtime).toBeNull();

    const published = await publishInvitationDraft(f.projectId, saved.data.revision);
    expect(published).toMatchObject({ success: true, data: { release: "rosa-ceremonial@1" } });
    if (!published.success) return;
    row = await f.event();
    expect(row).toMatchObject({ status: "published", runtime_revision: published.data.revision });
    const snapshot = row.published_runtime;
    expect(snapshot).toMatchObject({ release: { implementationKey: "rosa-ceremonial" } });
    expect((await f.publicRow())?.published_runtime).toEqual(snapshot);

    // A source change marks the draft stale; publishing that exact revision is refused.
    const answers = { ...(row.form_answers as Record<string, unknown>), xvDisplayName: "Lucía Renombrada" };
    expect((await service.from("events").update({ form_answers: answers }).eq("project_id", f.projectId)).error).toBeNull();
    const stale = await f.event();
    expect(stale.runtime_draft_stale).toBe(true);
    expect(await publishInvitationDraft(f.projectId, stale.runtime_revision)).toMatchObject({ success: false, code: "CONFLICT" });
    expect((await f.event()).published_runtime).toEqual(snapshot);

    // Saving again never touches what guests see.
    const resaved = await saveInvitationDraft(f.projectId);
    expect(resaved).toMatchObject({ success: true });
    row = await f.event();
    expect(row.runtime_draft).toMatchObject({ publicFacts: { event: expect.anything() } });
    expect(JSON.stringify(row.runtime_draft)).toContain("Lucía Renombrada");
    expect(row.published_runtime).toEqual(snapshot);
    expect(JSON.stringify((await f.publicRow())?.published_runtime)).not.toContain("Lucía Renombrada");
  });

  it("refuses to save or publish when the template differs from the ordered design", async () => {
    const f = await rosaProject("xv-romantico");
    const revision = (await f.event()).runtime_revision;
    expect((await service.rpc("onboarding_commercial_ready", { p_project_id: f.projectId })).data).toBe(true);
    const mismatch = { success: false, code: "VALIDATION_ERROR", error: expect.stringContaining("no coincide") };
    expect(await saveInvitationDraft(f.projectId)).toMatchObject(mismatch);
    expect(await publishInvitationDraft(f.projectId, revision)).toMatchObject(mismatch);
    expect(await f.event()).toMatchObject({ runtime_draft: null, published_runtime: null });
  });

  it("refuses to save or publish without confirmed payment", async () => {
    const f = await rosaProject();
    const saved = await saveInvitationDraft(f.projectId);
    expect(saved).toMatchObject({ success: true });
    if (!saved.success) return;
    const rejected = await service.from("project_payments").update({ status: "rejected" }).eq("project_id", f.projectId);
    expect(rejected.error).toBeNull();
    expect((await service.rpc("onboarding_commercial_ready", { p_project_id: f.projectId })).data).toBe(false);
    const draftBefore = (await f.event()).runtime_draft;
    expect(await saveInvitationDraft(f.projectId)).toMatchObject({ success: false, code: "ACTIVATION_REQUIRED" });
    expect(await publishInvitationDraft(f.projectId, saved.data.revision)).toMatchObject({ success: false, code: "ACTIVATION_REQUIRED" });
    const row = await f.event();
    expect(row.runtime_draft).toEqual(draftBefore);
    expect(row.published_runtime).toBeNull();
  });

  it("never lets anon read runtime_draft or form_answers", async () => {
    for (const column of ["runtime_draft", "form_answers"]) {
      const { data, error } = await anonClient().from("events").select(column).limit(1);
      expect((error as { code?: string } | null)?.code).toBe("42501");
      expect(data).toBeNull();
    }
  });
});
