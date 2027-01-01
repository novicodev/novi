import { beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => ({ createServiceRoleClient: (await import("./helpers")).serviceClient }));
vi.mock("@/lib/auth/authorization", async () => ({ getAuthorizedClient: async () => (await import("./helpers")).adminClient() }));
import { adminClient, anonClient, serviceClient } from "./helpers";
import { seedHistoricalClosure } from "../helpers/historical-closure";
import { historicalOrder, syntheticNoviOrder } from "../helpers/commercial-fixtures";
import { defaultProductionSettings, defaultRosaSettings } from "@/invitations/runtime/productionSettings";
import { cuentoDeHadasFixtureInput } from "@/invitations/templates/cuento-de-hadas/v1/fixtures";
import { daliaCoralFixtureInput } from "@/invitations/templates/dalia-coral/v1/fixtures";
import { nocheEncantadaFixtureInput } from "@/invitations/templates/noche-encantada/v1/fixtures";
import { hiloAzulFixtureInput } from "@/invitations/templates/hilo-azul/v1/fixtures";
import { jardinDePapelFixtureInput } from "@/invitations/templates/jardin-de-papel/v1/fixtures";
import { azaharFixtureInput } from "@/invitations/templates/azahar/v1/fixtures";
import { olivoFixtureInput } from "@/invitations/templates/olivo/v1/fixtures";
import { vitralFixtureInput } from "@/invitations/templates/vitral/v1/fixtures";
import { productionTemplateForDesign } from "@/invitations/templates/registry";
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import { rosaFixtureInput } from "@/invitations/templates/rosa-ceremonial/v1/fixtures";
import { hashOnboardingToken } from "@/lib/onboarding/access";
import { saveAutomaticDraft } from "@/invitations/production/automaticDraft";
import { publishInvitationDraft, saveInvitationDraft } from "@/invitations/production/actions";

const service = serviceClient();
let actorId: string;
beforeAll(async () => { actorId = (await (await adminClient()).auth.getUser()).data.user!.id; });

const designs = {
  "rosa-ceremonial": { settings: defaultRosaSettings, answers: () => rosaFixtureInput().correctedAnswers },
  "xv-romantico": { settings: () => defaultProductionSettings(productionTemplateForDesign("xv-romantico")!), answers: () => xvRomanticoFixtureInput().correctedAnswers },
  "cuento-de-hadas": { settings: () => defaultProductionSettings(productionTemplateForDesign("cuento-de-hadas")!), answers: () => cuentoDeHadasFixtureInput().correctedAnswers },
  "hilo-azul": { settings: () => defaultProductionSettings(productionTemplateForDesign("hilo-azul")!), answers: () => hiloAzulFixtureInput().correctedAnswers },
  "vitral": { settings: () => defaultProductionSettings(productionTemplateForDesign("vitral")!), answers: () => vitralFixtureInput().correctedAnswers },
  "jardin-de-papel": { settings: () => defaultProductionSettings(productionTemplateForDesign("jardin-de-papel")!), answers: () => jardinDePapelFixtureInput().correctedAnswers },
  "dalia-coral": { settings: () => defaultProductionSettings(productionTemplateForDesign("dalia-coral")!), answers: () => daliaCoralFixtureInput().correctedAnswers },
  "noche-encantada": { settings: () => defaultProductionSettings(productionTemplateForDesign("noche-encantada")!), answers: () => nocheEncantadaFixtureInput().correctedAnswers },
  "azahar": { settings: () => defaultProductionSettings(productionTemplateForDesign("azahar")!), answers: () => azaharFixtureInput().correctedAnswers },
  "olivo": { settings: () => defaultProductionSettings(productionTemplateForDesign("olivo")!), answers: () => olivoFixtureInput().correctedAnswers },
};

async function pilotProject(orderDesign = "rosa-ceremonial", design: keyof typeof designs = "rosa-ceremonial", confirmed = true) {
  const { settings, answers } = designs[design];
  const request = await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
    idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "Synthetic simplified production",
    contact_channel: "email", contact_value: "simplified@novi.test", event_type: design === "olivo" || design === "azahar" ? "boda" : "xv", consent_at: new Date().toISOString(),
    source: "integration", status: "qualified", catalog_design_id: design }).select("id,updated_at").single();
  expect(request.error).toBeNull();
  // Only new orders record the agreed variant that the automatic draft relies on.
  const snapshot = (confirmed ? historicalOrder : syntheticNoviOrder)({ eventName: "Synthetic XV", catalogDesignId: orderDesign as "rosa-ceremonial", confirmedAddonIds: [], paymentMode: "full" });
  const seeded = await seedHistoricalClosure(service, { requestId: request.data!.id, eventName: "Synthetic XV", design,
    total: snapshot.agreedTotal, deposit: snapshot.payment.amount, addons: [], snapshot, actorId, expectedUpdatedAt: request.data!.updated_at });
  const projectId = seeded.data.project_id as string;
  const payment = await service.from("project_payments").insert({ project_id: projectId, amount: snapshot.agreedTotal,
    payment_type: "deposit", method: "other", status: "confirmed", paid_at: new Date().toISOString(),
    source: "gateway", provider: "local-fixture", external_id: crypto.randomUUID() });
  expect(payment.error).toBeNull();
  if (!confirmed) {
    expect((await service.from("projects").update({ status: "ready" }).eq("id", projectId)).error).toBeNull();
  } else if (orderDesign === design) {
    expect((await service.rpc("save_project_production_settings", { p_project_id: projectId, p_actor_user_id: actorId,
      p_expected_revision: 0, p_settings: settings() })).error).toBeNull();
  } else {
    // The settings RPC already refuses a recipe that contradicts the order; force
    // the drift directly so the action's own order check is what is exercised.
    expect((await service.from("projects").update({ production_settings: settings() }).eq("id", projectId)).error).toBeNull();
  }
  expect((await service.from("events").update({ form_answers: answers() }).eq("project_id", projectId)).error).toBeNull();
  const projectSlug = (await service.from("projects").select("slug").eq("id", projectId).single()).data!.slug as string;
  const event = async () => (await service.from("events")
    .select("id,runtime_revision,runtime_draft,runtime_draft_stale,published_runtime,status,form_answers")
    .eq("project_id", projectId).single()).data!;
  const publicRow = async () => (await anonClient().from("published_invitations").select("slug,published_runtime").eq("slug", projectSlug).maybeSingle()).data;
  return { projectId, event, publicRow };
}

describe.sequential("simplified production: save draft → publish previewed revision", () => {
  it("saves privately, publishes only the previewed fresh revision, and keeps the public snapshot until publishing", async () => {
    const f = await pilotProject();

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

  it.each([["cuento-de-hadas", "castillo"], ["hilo-azul", "bordado"], ["vitral", "vidriera"], ["jardin-de-papel", "recorte"], ["dalia-coral", "flor-gigante"], ["olivo", "papeleria"], ["noche-encantada", "medianoche"], ["azahar", "tallada"]] as const)("saves and publishes %s with no database recipe of its own", async (design, variant) => {
    const f = await pilotProject(design, design);
    const saved = await saveInvitationDraft(f.projectId);
    expect(saved).toMatchObject({ success: true, data: { release: `${design}@1` } });
    if (!saved.success) return;
    expect(await publishInvitationDraft(f.projectId, saved.data.revision)).toMatchObject({ success: true, data: { release: `${design}@1` } });
    expect((await f.publicRow())?.published_runtime).toMatchObject({ release: { implementationKey: design, version: 1 }, design: { variant } });
  });

  it("refuses to save or publish when the template differs from the ordered design", async () => {
    const f = await pilotProject("xv-romantico");
    const revision = (await f.event()).runtime_revision;
    expect((await service.rpc("onboarding_commercial_ready", { p_project_id: f.projectId })).data).toBe(true);
    const mismatch = { success: false, code: "VALIDATION_ERROR", error: expect.stringContaining("no coincide") };
    expect(await saveInvitationDraft(f.projectId)).toMatchObject(mismatch);
    expect(await publishInvitationDraft(f.projectId, revision)).toMatchObject(mismatch);
    expect(await f.event()).toMatchObject({ runtime_draft: null, published_runtime: null });
  });

  it("refuses to save or publish without confirmed payment", async () => {
    const f = await pilotProject();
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

  it("saves the draft by itself with the agreed variant and the client's photo, and keeps the operator's choices", async () => {
    const f = await pilotProject("rosa-ceremonial", "rosa-ceremonial", false);
    const settings = async () => (await service.from("projects").select("production_settings").eq("id", f.projectId).single()).data!.production_settings;
    const addPhoto = async () => {
      const id = crypto.randomUUID();
      expect((await service.from("project_assets").insert({ id, project_id: f.projectId, storage_path: `projects/${f.projectId}/assets/${id}.png`,
        filename: "hero.png", mime_type: "image/png", byte_size: 1, purpose: "invitation", usage_consent_at: new Date().toISOString(),
        asset_intent: "hero", approved_alt: "Synthetic portrait" })).error).toBeNull();
      return id;
    };
    const first = await addPhoto();

    await saveAutomaticDraft(f.projectId);
    expect(await settings()).toMatchObject({ revision: 1, variant: "tul-floral", heroAssetId: first });
    const row = await f.event();
    expect(row).toMatchObject({ runtime_draft: expect.anything(), runtime_draft_stale: false, published_runtime: null });
    expect(row.status).not.toBe("published");
    expect((await service.from("project_activity").select("actor_kind").eq("project_id", f.projectId).eq("event_type", "production_settings_confirmed")).data).toEqual([{ actor_kind: "system" }]);

    // Corrected data refreshes the draft without touching the settings.
    const answers = { ...(row.form_answers as Record<string, unknown>), xvDisplayName: "Lucía Corregida" };
    expect((await service.from("events").update({ form_answers: answers }).eq("project_id", f.projectId)).error).toBeNull();
    await saveAutomaticDraft(f.projectId);
    expect(await f.event()).toMatchObject({ runtime_draft_stale: false });
    expect(JSON.stringify((await f.event()).runtime_draft)).toContain("Lucía Corregida");
    expect(await settings()).toMatchObject({ revision: 1 });

    // The client replaces the photo; later the operator chooses none and that stands.
    expect((await service.from("project_assets").delete().eq("id", first)).error).toBeNull();
    const second = await addPhoto();
    await saveAutomaticDraft(f.projectId);
    expect(await settings()).toMatchObject({ revision: 2, heroAssetId: second });
    expect((await service.from("projects").update({ production_settings: { ...(await settings()), revision: 3, heroAssetId: null } }).eq("id", f.projectId)).error).toBeNull();
    await saveAutomaticDraft(f.projectId);
    expect(await settings()).toMatchObject({ revision: 3, heroAssetId: null });
    expect(await f.event()).toMatchObject({ runtime_draft_stale: false });
  });

  it("leaves the draft ready to approve in a design that still uses approval", async () => {
    const f = await pilotProject("xv-romantico", "xv-romantico", false);
    await saveAutomaticDraft(f.projectId);
    expect(await f.event()).toMatchObject({ runtime_draft: { release: { implementationKey: "xv-romantico" } }, runtime_draft_stale: false, published_runtime: null });
  });

  it("does not save anything by itself while the form is open or the design differs from the order", async () => {
    const open = await pilotProject("rosa-ceremonial", "rosa-ceremonial", false);
    expect((await service.from("projects").update({ status: "draft" }).eq("id", open.projectId)).error).toBeNull();
    const mismatch = await pilotProject("xv-romantico", "rosa-ceremonial", false);
    for (const f of [open, mismatch]) {
      await saveAutomaticDraft(f.projectId);
      expect((await f.event()).runtime_draft).toBeNull();
      expect((await service.from("projects").select("production_settings").eq("id", f.projectId).single()).data!.production_settings).toBeNull();
    }
  });

  it("never lets anon read runtime_draft or form_answers", async () => {
    for (const column of ["runtime_draft", "form_answers"]) {
      const { data, error } = await anonClient().from("events").select(column).limit(1);
      expect((error as { code?: string } | null)?.code).toBe("42501");
      expect(data).toBeNull();
    }
  });
});
