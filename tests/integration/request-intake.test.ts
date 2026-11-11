import { syntheticAstroOrder as buildOrderSnapshot } from "../helpers/commercial-fixtures";
import { CommercialAddonSelectionSchema } from "@/lib/commercial/addons";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { serviceClient, anonClient, plainUserClient } from "./helpers";
import { hashOnboardingToken } from "@/lib/onboarding/access";
import { buildCorrectedEventState } from "@/lib/onboarding/correction";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => ({ createServiceRoleClient: (await import("./helpers")).serviceClient }));
import { getProjectOnboarding } from "@/lib/actions/project-onboarding";
import { beginRequestIntake, saveRequestIntakeCheckpoint } from "@/lib/actions/request-intake";

const service = serviceClient();
let actorId: string;
beforeAll(async () => { actorId = (await service.auth.admin.listUsers({ perPage: 1000 })).data.users.find((user) => user.app_metadata.role === "admin")!.id; });

describe("legacy request intake preservation", () => {
  it("retires public creation/mutation before database effects", async () => {
    expect(await beginRequestIntake({})).toMatchObject({ success: false, code: "AWAITING_ADMIN_CONFIRMATION" });
    expect(await saveRequestIntakeCheckpoint({})).toMatchObject({ success: false, code: "AWAITING_ADMIN_CONFIRMATION" });
    for (const client of [service, anonClient(), await plainUserClient()]) {
      expect((await client.rpc("begin_request_intake", { p_idempotency_hash: "a".repeat(64), p_token_hash: "b".repeat(64) })).error).not.toBeNull();
    }
  });
  it("promotes stored facts and asset paths without access, then reuses the legacy token only after activation", async () => {
    const token = crypto.randomUUID().replaceAll("-", "").repeat(2);
    const futureId = crypto.randomUUID();
    const answers = { type: "xv", xvDisplayName: "Alma", xvDate: "2027-08-15", hasReligiousCeremony: "no", receptionVenue: "Salón", receptionAddress: "Calle 1", receptionTime: "18:00" };
    const request = await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`, idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "Alma fixture", contact_channel: "email", contact_value: "legacy@novi.test", event_type: "xv", consent_at: new Date().toISOString(), source: "integration", status: "qualified", catalog_design_id: "cielo-floral", requested_addons: ["music", "photo-gallery"], intake_state: "submitted" }).select("id,updated_at").single();
    expect(request.error).toBeNull();
    const requestId = request.data!.id;
    expect((await service.from("request_intakes").insert({ request_id: requestId, future_project_id: futureId, token_hash: hashOnboardingToken(token), form_answers: answers, revision: 4, status: "submitted" })).error).toBeNull();
    const assetId = crypto.randomUUID(); const path = `projects/${futureId}/assets/${assetId}.png`;
    expect((await service.from("request_intake_assets").insert({ id: assetId, request_id: requestId, storage_path: path, filename: "principal.png", mime_type: "image/png", byte_size: 100, approved_alt: "Retrato de Alma", usage_consent_at: new Date().toISOString(), status: "ready" })).error).toBeNull();
    const state = buildCorrectedEventState({ eventType: "xv", templateKey: null, answers, capabilities: resolveCommercialAccess({}).onboardingCapabilities, eventIdentity: { name: "XV Alma", slug: `evento-${futureId.replaceAll("-", "")}` } });
    const args = { p_request_id: requestId, p_event_name: "XV Alma", p_catalog_design_id: "cielo-floral", p_total: 123000, p_deposit: 123000, p_confirmed_addons: ["music"], p_commercial_snapshot: buildOrderSnapshot({ eventName: "XV Alma", catalogDesignId: "cielo-floral", confirmedAddonIds: CommercialAddonSelectionSchema.parse(["music"]), agreedTotal: 123000, adjustmentReason: "Fixture comercial" }), p_actor_user_id: actorId, p_expected_updated_at: request.data!.updated_at, p_intake_revision: 4, p_event_state: { ...state, form_answers: answers } };
    expect((await service.rpc("confirm_base_invitation_request", { ...args, p_intake_revision: 3 })).error).not.toBeNull();
    expect((await service.rpc("confirm_base_invitation_request", args)).error).toBeNull();
    expect((await service.rpc("confirm_base_invitation_request", args)).data.existing).toBe(true);
    expect((await service.from("project_entitlement_grants").select("*").eq("project_id", futureId)).data).toEqual([]);
    expect((await service.from("project_onboarding_access").select("*").eq("project_id", futureId)).data).toEqual([]);
    const promotedEvent = await service.from("events").select("form_answers,slug,invitation_config").eq("project_id", futureId).single();
    expect(promotedEvent.data?.form_answers).toEqual(answers);
    expect(promotedEvent.data?.slug).toMatch(/^xv-alma(?:-[0-9]+)?$/);
    expect(promotedEvent.data?.invitation_config.event.slug).toBe(promotedEvent.data?.slug);
    expect((await service.from("projects").select("slug").eq("id", futureId).single()).data?.slug).toBe(promotedEvent.data?.slug);
    expect((await service.from("project_assets").select("storage_path,approved_alt").eq("id", assetId).single()).data).toEqual({ storage_path: path, approved_alt: "Retrato de Alma" });
    expect((await getProjectOnboarding(token)).success).toBe(false);
    const project = await service.from("projects").select("order_id").eq("id", futureId).single();
    const order = await service.from("orders").select("updated_at").eq("id", project.data!.order_id).single();
    const activation = await service.rpc("activate_paid_onboarding", { p_project_id: futureId, p_expected_updated_at: order.data!.updated_at, p_token_hash: "f".repeat(64), p_actor_user_id: actorId, p_exception_reason: "Excepción autorizada del fixture de compatibilidad" });
    expect(activation.error).toBeNull(); expect(activation.data.reused_token).toBe(true);
    expect((await getProjectOnboarding(token)).success).toBe(true);
    expect((await service.from("request_intakes").select("form_answers,status").eq("request_id", requestId).single()).data).toEqual({ form_answers: {}, status: "promoted" });
  });
});
