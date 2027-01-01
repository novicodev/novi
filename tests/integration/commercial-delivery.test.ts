import { beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => ({ createServiceRoleClient: (await import("./helpers")).serviceClient }));
vi.mock("@/lib/analytics/capi-immediate", () => ({ scheduleCapiEvent: vi.fn() }));
import { serviceClient, anonClient, plainUserClient, testEnv } from "./helpers";
import { buildOrderSnapshot } from "@/lib/commercial/order";
import { buildRequestQuote } from "@/lib/commercial/quote";
import { historicalQuote } from "../helpers/commercial-fixtures";
import { hashRequestValue } from "@/lib/service-requests";
import { submitServiceRequest } from "@/lib/actions/service-requests";
import { defaultRosaSettings } from "@/invitations/runtime/productionSettings";
import { historicalOrder } from "../helpers/commercial-fixtures";
import { seedHistoricalClosure } from "../helpers/historical-closure";
import { COMMERCIAL_ADDONS, type CommercialAddonId } from "@/lib/commercial/addons";
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate: async () => ({ authorized: true, data: { user_id: actor } }) }));
import { convertServiceRequest } from "@/lib/actions/project-onboarding-admin";

const service = serviceClient();
let actor: string;
beforeAll(async () => {
  process.env.SERVICE_REQUEST_HMAC_SECRET = testEnv().SERVICE_REQUEST_HMAC_SECRET;
  actor = (await service.auth.admin.listUsers({ perPage: 1000 })).data.users.find((user) => user.app_metadata.role === "admin")!.id;
});
const scope = { eventName: "Delivery synthetic", catalogDesignId: "rosa-ceremonial", variantSlug: "tul-floral",
  confirmedAddonIds: [], delivery: { destination: "novi", release: { implementationKey: "rosa-ceremonial", version: 1 } } } as const;

async function args(snapshot = buildOrderSnapshot({ ...scope, confirmedAddonIds: [] })) {
  const contact = `${crypto.randomUUID()}@novi.test`;
  const request = await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
    idempotency_hash: hashRequestValue(crypto.randomUUID()), contact_name: scope.eventName, contact_channel: "email", contact_value: contact,
    event_type: "xv", consent_at: new Date().toISOString(), source: "integration", status: "qualified" }).select("id,updated_at").single();
  expect(request.error).toBeNull();
  return { contact, rpc: { p_request_id: request.data!.id, p_event_name: scope.eventName, p_catalog_design_id: snapshot.design.id,
    p_total: snapshot.agreedTotal, p_deposit: snapshot.payment.amount, p_confirmed_addons: snapshot.addons.map((addon) => addon.id),
    p_expected_updated_at: request.data!.updated_at, p_actor_user_id: actor, p_commercial_snapshot: snapshot } };
}

describe("commercial delivery persistence", () => {
  it.each([{ selected: ["music"] }, { selected: ["photo-gallery", "animated-envelope"] }] as const)("preserves public Astro intent $selected and its idempotent quote without hierarchy", async ({ selected }) => {
    const key = crypto.randomUUID();
    const contactValue = `${key}@novi.test`;
    const quote = buildRequestQuote("vino-editorial", "vino-tipografico", selected);
    const input = { contactName: "Synthetic Astro intent", contactChannel: "email", contactValue, eventType: "xv", consent: true,
      idempotencyKey: key, familySlug: "vino-editorial", variantSlug: "vino-tipografico", requestedAddons: selected, reviewedQuote: quote };
    const result = await submitServiceRequest(input);
    expect(result).toMatchObject({ success: true, data: { quote } });
    expect(await submitServiceRequest(input)).toEqual(result);
    const saved = await service.from("service_requests").select("project_id,requested_addons,commercial_snapshot").eq("contact_value", contactValue).single();
    expect(saved.error).toBeNull();
    expect(saved.data).toMatchObject({ project_id: null, requested_addons: selected, commercial_snapshot: quote });
    expect((await service.from("customers").select("id").eq("email", contactValue)).data).toEqual([]);
  });
  it("rejects unsupported Novi addons and malformed delivery with zero hierarchy", async () => {
    for (const addon of ["music", "photo-gallery", "animated-envelope"] as const) {
      const base = await args();
      const price = historicalQuote("rosa-ceremonial", "tul-floral", [addon]);
      for (const delivery of [scope.delivery, { destination: "astro", availabilityEvidence: "" }, undefined]) {
        const snapshot = { ...base.rpc.p_commercial_snapshot, delivery, addons: price.addons, calculatedTotal: price.total, agreedTotal: price.total, payment: { mode: "full", amount: price.total } };
        const result = await service.rpc("confirm_base_invitation_request", { ...base.rpc, p_total: price.total, p_deposit: price.total, p_confirmed_addons: [addon], p_commercial_snapshot: snapshot });
        expect(result.error?.message).toContain("Undeliverable commercial scope");
      }
      expect((await service.from("service_requests").select("project_id,status").eq("id", base.rpc.p_request_id).single()).data).toEqual({ project_id: null, status: "qualified" });
      expect((await service.from("customers").select("id").eq("email", base.contact)).data).toEqual([]);
    }
  });
  it("accepts a Novi release of any registered template and only for its own design", async () => {
    const order = (design: string, implementationKey: string) => ({ ...historicalOrder({ eventName: scope.eventName, catalogDesignId: design as "rosa-ceremonial", confirmedAddonIds: [] }),
      variant: { id: "castillo", name: "Castillo" }, delivery: { destination: "novi", release: { implementationKey, version: 1 } } });
    const confirm = async (snapshot: ReturnType<typeof order>) => service.rpc("confirm_base_invitation_request", { ...(await args(snapshot as never)).rpc });
    expect((await confirm(order("cuento-de-hadas", "cuento-de-hadas"))).error).toBeNull();
    expect((await confirm(order("cuento-de-hadas", "rosa-ceremonial"))).error?.message).toContain("Undeliverable commercial scope");
    expect((await confirm(order("rosa-ceremonial", "rosa-ceremonial"))).error?.message).toContain("Undeliverable commercial scope");
  });
  it("accepts music and gallery for the open templates, never the envelope", async () => {
    const confirm = async (addons: CommercialAddonId[]) => {
      const price = historicalQuote("rosa-ceremonial", "tul-floral", addons);
      const snapshot = { ...historicalOrder({ eventName: scope.eventName, catalogDesignId: "rosa-ceremonial", confirmedAddonIds: [] }), design: { id: "vitral", name: "Vitral" }, variant: { id: "vidriera", name: "Vidriera" },
        delivery: { destination: "novi", release: { implementationKey: "vitral", version: 1 } }, addons: price.addons, calculatedTotal: price.total, agreedTotal: price.total, payment: { mode: "full", amount: price.total } };
      const base = await args(snapshot as never);
      return service.rpc("confirm_base_invitation_request", { ...base.rpc, p_total: price.total, p_deposit: price.total, p_confirmed_addons: addons });
    };
    expect((await confirm(["music", "photo-gallery", "novi-rsvp"])).error).toBeNull();
    expect((await confirm(["music", "animated-envelope"])).error?.message).toContain("Undeliverable commercial scope");
  });
  it.each([["hilo-azul", "bordado"], ["vitral", "vidriera"], ["jardin-de-papel", "recorte"], ["dalia-coral", "flor-gigante"], ["olivo", "papeleria"], ["noche-encantada", "medianoche"], ["azahar", "tallada"]] as const)("takes %s from the public request to a confirmed order with its three extras", async (design, variant) => {
    const extras: CommercialAddonId[] = ["music", "photo-gallery", "novi-rsvp"];
    const key = crypto.randomUUID(), contactValue = `${key}@novi.test`, quote = buildRequestQuote(design, variant, extras);
    const request = { contactName: "Catalog synthetic", contactChannel: "email", contactValue, eventType: design === "olivo" || design === "azahar" ? "boda" : "xv", consent: true, idempotencyKey: key, familySlug: design, variantSlug: variant };
    expect(await submitServiceRequest({ ...request, requestedAddons: ["animated-envelope"], reviewedQuote: quote })).toMatchObject({ success: false, code: "UNDELIVERABLE_ADDONS" });
    expect(await submitServiceRequest({ ...request, requestedAddons: extras, reviewedQuote: quote })).toMatchObject({ success: true, data: { quote: { total: 134600 } } });
    const saved = await service.from("service_requests").update({ status: "qualified" }).eq("contact_value", contactValue).select("id,updated_at,catalog_design_id,requested_addons").single();
    expect(saved.data).toMatchObject({ catalog_design_id: design, requested_addons: extras });
    const result = await convertServiceRequest({ requestId: saved.data!.id, expectedUpdatedAt: saved.data!.updated_at, eventName: "XV sintético", catalogDesignId: design, variantSlug: variant,
      confirmedAddonIds: extras, delivery: { destination: "novi", release: { implementationKey: design, version: 1 } } });
    expect(result).toMatchObject({ success: true });
    const project = (await service.from("projects").select("order_id,catalog_design_id,project_mode").eq("id", result.success ? result.data.projectId : "").single()).data!;
    expect(project).toMatchObject({ catalog_design_id: design, project_mode: "shared-runtime" });
    expect((await service.from("orders").select("commercial_snapshot").eq("id", project.order_id).single()).data?.commercial_snapshot)
      .toMatchObject({ design: { id: design }, variant: { id: variant }, agreedTotal: 134600, delivery: { destination: "novi" } });
  });
  it.each([
    { addons: [], variantSlug: undefined, evidence: false },
    { addons: ["music", "photo-gallery"], variantSlug: null, evidence: false },
    { addons: ["music"], variantSlug: "vino-tipografico", evidence: false },
    { addons: ["music"], variantSlug: "vino-tipografico", evidence: true },
  ] as const)("confirms manual scope $addons / $variantSlug / evidence=$evidence and replays it exactly", async ({ addons, variantSlug, evidence }) => {
    const delivery = evidence ? { destination: "astro", availabilityEvidence: "Historical availability: reviewed delivery with explicit variant." } as const : { destination: "astro" } as const;
    const selection = { ...scope, catalogDesignId: "vino-editorial", confirmedAddonIds: [...addons], variantSlug, delivery } as const;
    const snapshot = buildOrderSnapshot({ ...selection, confirmedAddonIds: [...addons] });
    const fixture = await args(snapshot);
    const input = { ...selection, requestId: fixture.rpc.p_request_id, expectedUpdatedAt: fixture.rpc.p_expected_updated_at };
    const results = await Promise.all([convertServiceRequest(input), convertServiceRequest(input)]);
    expect(results.every((result) => result.success)).toBe(true);
    const saved = (await service.from("service_requests").select("project_id").eq("id", fixture.rpc.p_request_id).single()).data!;
    const project = (await service.from("projects").select("order_id").eq("id", saved.project_id).single()).data!;
    expect((await service.from("orders").select("commercial_snapshot").eq("id", project.order_id).single()).data?.commercial_snapshot).toEqual(snapshot);
    expect((await service.from("customers").select("id").eq("email", fixture.contact)).data).toHaveLength(1);
    expect((await service.from("project_entitlement_grants").select("entitlement").eq("project_id", saved.project_id)).data).toEqual([]);
    expect((await service.from("project_onboarding_access").select("id").eq("project_id", saved.project_id)).data).toEqual([]);
    expect(await convertServiceRequest({ ...input, variantSlug: variantSlug ? null : "vino-tipografico" })).toMatchObject({ success: false, code: "REVISION_CONFLICT" });
    expect((await service.from("projects").update({ production_settings: defaultRosaSettings() }).eq("id", saved.project_id)).error?.message).toContain("Astro delivery");
  });
  it("keeps the SQL Novi gate strict when variant or recipe is missing", async () => {
    for (const changes of [{ variant: null }, { variant: undefined }, { variant: { id: "" } }, { delivery: { destination: "novi" } },
      { delivery: { destination: "novi", release: { implementationKey: "rosa-ceremonial", version: 2 } } }]) {
      const fixture = await args();
      expect((await service.rpc("confirm_base_invitation_request", { ...fixture.rpc,
        p_commercial_snapshot: { ...fixture.rpc.p_commercial_snapshot, ...changes } })).error?.message).toContain("Undeliverable commercial scope");
      expect((await service.from("customers").select("id").eq("email", fixture.contact)).data).toEqual([]);
    }
  });
  it("confirms Novi RSVP once under concurrency without grants and freezes its exact release", async () => {
    const fixture = await args(buildOrderSnapshot({ ...scope, confirmedAddonIds: ["novi-rsvp"] }));
    const results = await Promise.all([service.rpc("confirm_base_invitation_request", fixture.rpc), service.rpc("confirm_base_invitation_request", fixture.rpc)]);
    expect(results.map((result) => result.error)).toEqual([null, null]);
    expect(results.map((result) => result.data.existing).sort()).toEqual([false, true]);
    const projectId = results[0].data.project_id;
    const project = (await service.from("projects").select("order_id").eq("id", projectId).single()).data!;
    const order = (await service.from("orders").select("commercial_snapshot").eq("id", project.order_id).single()).data!;
    expect(order.commercial_snapshot).toEqual(fixture.rpc.p_commercial_snapshot);
    expect(await convertServiceRequest({ ...scope, confirmedAddonIds: ["novi-rsvp"], requestId: fixture.rpc.p_request_id,
      expectedUpdatedAt: fixture.rpc.p_expected_updated_at })).toMatchObject({ success: true, data: { projectId, existing: true } });
    expect((await service.from("project_entitlement_grants").select("entitlement").eq("project_id", projectId)).data).toEqual([]);
    expect((await service.from("orders").update({ commercial_snapshot: { ...order.commercial_snapshot, delivery: { destination: "astro" } } }).eq("id", project.order_id)).error?.message).toContain("immutable");
    for (const client of [anonClient(), await plainUserClient()]) expect((await client.rpc("confirm_base_invitation_request", fixture.rpc)).error).not.toBeNull();
  });
  it("preserves reviewed Astro extras without a React recipe and blocks Novi production", async () => {
    const fixture = await args(buildOrderSnapshot({ ...scope, catalogDesignId: "vino-editorial", variantSlug: "vino-tipografico", confirmedAddonIds: ["music"],
      delivery: { destination: "astro", availabilityEvidence: "Synthetic reviewed Astro delivery: music tested for this exact design and variant." } }));
    const result = await service.rpc("confirm_base_invitation_request", fixture.rpc);
    expect(result.error).toBeNull();
    const projectId = result.data.project_id;
    expect((await service.from("projects").update({ production_settings: defaultRosaSettings() }).eq("id", projectId)).error?.message).toContain("Astro delivery");
    expect((await service.from("events").update({ runtime_draft: { release: scope.delivery.release } }).eq("id", result.data.event_id)).error?.message).toContain("Astro delivery");
    expect((await service.rpc("confirm_base_invitation_request", fixture.rpc)).data).toMatchObject({ existing: true, project_id: projectId });
  });
  it("returns original public evidence without repricing its historical addon", async () => {
    const key = crypto.randomUUID();
    const quote = { ...historicalQuote("rosa-ceremonial", "tul-floral", ["music"]), total: 45000 };
    const reference = `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;
    const inserted = await service.from("service_requests").insert({ public_ref: reference, idempotency_hash: hashRequestValue(key), contact_name: "Historical synthetic",
      contact_channel: "email", contact_value: `${key}@novi.test`, event_type: "xv", consent_at: new Date().toISOString(), source: "integration", commercial_snapshot: quote });
    expect(inserted.error).toBeNull();
    expect(buildRequestQuote("rosa-ceremonial", "tul-floral", ["music"]).total).not.toBe(quote.total);
    expect(await submitServiceRequest({ contactName: "Historical synthetic", contactChannel: "email", contactValue: `${key}@novi.test`, eventType: "xv", consent: true,
      idempotencyKey: key, familySlug: "rosa-ceremonial", variantSlug: "tul-floral", requestedAddons: ["music"], reviewedQuote: quote })).toMatchObject({ success: true, data: { reference, quote } });
  });
  it("replays a historical incompatible agreement without repricing or changing its snapshot", async () => {
    const fixture = await args();
    const snapshot = historicalOrder({ eventName: scope.eventName, catalogDesignId: "rosa-ceremonial", confirmedAddonIds: ["music"] });
    const closed = await seedHistoricalClosure(service, { requestId: fixture.rpc.p_request_id, design: "rosa-ceremonial", eventName: scope.eventName,
      total: snapshot.agreedTotal, deposit: snapshot.payment.amount, addons: ["music"], snapshot, actorId: actor, expectedUpdatedAt: fixture.rpc.p_expected_updated_at });
    const originalPrice = COMMERCIAL_ADDONS[0].price;
    try {
      COMMERCIAL_ADDONS[0].price += 1000;
      expect(await convertServiceRequest({ requestId: fixture.rpc.p_request_id, expectedUpdatedAt: fixture.rpc.p_expected_updated_at,
        eventName: scope.eventName, catalogDesignId: "rosa-ceremonial", confirmedAddonIds: ["music"] })).toMatchObject({ success: true, data: { existing: true, projectId: closed.data.project_id } });
      const project = (await service.from("projects").select("order_id").eq("id", closed.data.project_id).single()).data!;
      expect((await service.from("orders").select("commercial_snapshot").eq("id", project.order_id).single()).data?.commercial_snapshot).toEqual(snapshot);
      expect(await convertServiceRequest({ requestId: fixture.rpc.p_request_id, expectedUpdatedAt: fixture.rpc.p_expected_updated_at,
        eventName: scope.eventName, catalogDesignId: "rosa-ceremonial", confirmedAddonIds: [] })).toMatchObject({ success: false, code: "REVISION_CONFLICT" });
    } finally { COMMERCIAL_ADDONS[0].price = originalPrice; }
  });
  it("keeps historical NULL evidence NULL on an exact replay", async () => {
    const fixture = await args();
    const closed = await seedHistoricalClosure(service, { requestId: fixture.rpc.p_request_id, design: "rosa-ceremonial", eventName: scope.eventName,
      total: 100, deposit: 100, addons: [], snapshot: null, actorId: actor, expectedUpdatedAt: fixture.rpc.p_expected_updated_at });
    expect(await convertServiceRequest({ requestId: fixture.rpc.p_request_id, expectedUpdatedAt: fixture.rpc.p_expected_updated_at,
      eventName: scope.eventName, catalogDesignId: "rosa-ceremonial", confirmedAddonIds: [], agreedTotal: 100 })).toMatchObject({ success: true, data: { existing: true, projectId: closed.data.project_id } });
    const project = (await service.from("projects").select("order_id").eq("id", closed.data.project_id).single()).data!;
    expect((await service.from("orders").select("commercial_snapshot").eq("id", project.order_id).single()).data?.commercial_snapshot).toBeNull();
  });
});
