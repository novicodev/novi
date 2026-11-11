import { beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => ({ createServiceRoleClient: (await import("./helpers")).serviceClient }));
vi.mock("@/lib/analytics/capi-immediate", () => ({ scheduleCapiEvent: vi.fn() }));
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate: async () => ({ authorized: true, data: { user_id: actor } }) }));
import { serviceClient, testEnv } from "./helpers";
import { submitServiceRequest } from "@/lib/actions/service-requests";
import { convertServiceRequest } from "@/lib/actions/project-onboarding-admin";
import { buildRequestQuote } from "@/lib/commercial/quote";
import { portfolioFamilies } from "@/lib/portfolio/catalog";
import { hashRequestValue } from "@/lib/service-requests";

const service = serviceClient();
let actor: string;
beforeAll(async () => {
  process.env.SERVICE_REQUEST_HMAC_SECRET = testEnv().SERVICE_REQUEST_HMAC_SECRET;
  actor = (await service.auth.admin.listUsers({ perPage: 1000 })).data.users.find((user) => user.app_metadata.role === "admin")!.id;
});
const selection = { familySlug: "vino-editorial", variantSlug: "vino-tipografico" };
function input() {
  const key = crypto.randomUUID();
  return { ...selection, contactName: "Eligibility synthetic", contactChannel: "email", contactValue: `${key}@novi.test`,
    eventType: "xv", consent: true, idempotencyKey: key, reviewedQuote: buildRequestQuote(selection.familySlug, selection.variantSlug, []) };
}
async function noHierarchy(contact: string, requestId?: string) {
  expect((await service.from("customers").select("id").eq("email", contact)).data).toEqual([]);
  if (requestId) expect((await service.from("service_requests").select("project_id,status").eq("id", requestId).single()).data)
    .toEqual({ project_id: null, status: "qualified" });
}

describe("server design/event eligibility with real persistence", () => {
  it.each([
    { ...selection, eventType: "boda" },
    { familySlug: "luz-de-gracia", variantSlug: "arco-eucaristico", eventType: "first-communion" },
    { familySlug: "vino-editorial", variantSlug: "atardecer", eventType: "xv" },
  ])("rejects $familySlug/$variantSlug/$eventType without a request or hierarchy", async (changes) => {
    const payload = { ...input(), ...changes };
    expect(await submitServiceRequest(payload)).toMatchObject({ success: false });
    expect((await service.from("service_requests").select("id").eq("contact_value", payload.contactValue)).data).toEqual([]);
    await noHierarchy(payload.contactValue);
  });
  it("rejects incompatible historical intent at new closure without allocating hierarchy", async () => {
    const payload = input();
    const inserted = await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
      idempotency_hash: hashRequestValue(payload.idempotencyKey), contact_name: payload.contactName, contact_channel: "email", contact_value: payload.contactValue,
      event_type: "boda", consent_at: new Date().toISOString(), source: "integration", status: "qualified", commercial_snapshot: null }).select("id,updated_at").single();
    expect(inserted.error).toBeNull();
    expect(await convertServiceRequest({ requestId: inserted.data!.id, expectedUpdatedAt: inserted.data!.updated_at,
      eventName: payload.contactName, catalogDesignId: selection.familySlug, variantSlug: selection.variantSlug,
      confirmedAddonIds: [], delivery: { destination: "astro" } })).toMatchObject({ success: false, code: "DESIGN_INELIGIBLE" });
    await noHierarchy(payload.contactValue, inserted.data!.id);
    expect((await service.from("service_requests").select("commercial_snapshot").eq("id", inserted.data!.id).single()).data?.commercial_snapshot).toBeNull();
  });
  it("returns original evidence after catalog change, but does not authorize a new close", async () => {
    const payload = input();
    const first = await submitServiceRequest(payload);
    expect(first.success).toBe(true);
    const saved = await service.from("service_requests").update({ status: "qualified" }).eq("contact_value", payload.contactValue).select("id,updated_at").single();
    expect(saved.error).toBeNull();
    const family = portfolioFamilies.find((item) => item.slug === selection.familySlug)!;
    const original = family.requestEnabled;
    try {
      family.requestEnabled = false;
      expect(await submitServiceRequest(payload)).toEqual(first);
      expect(await convertServiceRequest({ requestId: saved.data!.id, expectedUpdatedAt: saved.data!.updated_at,
        eventName: payload.contactName, catalogDesignId: family.slug, variantSlug: selection.variantSlug,
        confirmedAddonIds: [], delivery: { destination: "astro" } })).toMatchObject({ success: false });
      await noHierarchy(payload.contactValue, saved.data!.id);
    } finally { family.requestEnabled = original; }
  });
  it("keeps simultaneous submissions and eligible Astro closures idempotent", async () => {
    const payload = input();
    const requests = await Promise.all([submitServiceRequest(payload), submitServiceRequest(payload)]);
    expect(requests[0]).toEqual(requests[1]);
    expect(requests[0].success).toBe(true);
    const rows = await service.from("service_requests").select("id").eq("contact_value", payload.contactValue);
    expect(rows.data).toHaveLength(1);
    const saved = await service.from("service_requests").update({ status: "qualified" }).eq("id", rows.data![0].id).select("updated_at").single();
    const scope = { requestId: rows.data![0].id, expectedUpdatedAt: saved.data!.updated_at, eventName: payload.contactName,
      catalogDesignId: selection.familySlug, variantSlug: selection.variantSlug, confirmedAddonIds: [], delivery: { destination: "astro" } };
    const results = await Promise.all([convertServiceRequest(scope), convertServiceRequest(scope)]);
    expect(results.every((result) => result.success)).toBe(true);
    expect(results[0].success && results[1].success && results[0].data.projectId).toBe(results[1].success && results[1].data.projectId);
    expect((await service.from("customers").select("id").eq("email", payload.contactValue)).data).toHaveLength(1);
    const family = portfolioFamilies.find((item) => item.slug === selection.familySlug)!;
    const original = family.requestEnabled;
    try {
      family.requestEnabled = false;
      expect(await convertServiceRequest(scope)).toMatchObject({ success: true, data: { existing: true } });
      expect(await convertServiceRequest({ ...scope, variantSlug: "atardecer" })).toMatchObject({ success: false, code: "REVISION_CONFLICT" });
    } finally { family.requestEnabled = original; }
  });
});
