vi.mock("server-only", () => ({}));
import { beforeAll, describe, expect, it, vi } from "vitest";
import { serviceClient, anonClient, adminClient, plainUserClient, testEnv } from "./helpers";
import { buildRequestQuote } from "@/lib/commercial/quote";
import { createRequestReference } from "@/lib/service-requests";

vi.mock("@/lib/supabase/server", async () => {
  const { serviceClient } = await import("./helpers");
  return { createServiceRoleClient: serviceClient };
});
import { submitServiceRequest } from "@/lib/actions/service-requests";

beforeAll(() => { process.env.SERVICE_REQUEST_HMAC_SECRET = testEnv().SERVICE_REQUEST_HMAC_SECRET; });

function input() {
  return {
    contactName: "Cotización fixture", contactChannel: "email", contactValue: `${crypto.randomUUID()}@novi.test`,
    eventType: "xv", consent: true, idempotencyKey: crypto.randomUUID(),
    familySlug: "rosa-ceremonial", variantSlug: "tul-floral", requestedAddons: ["novi-rsvp"],
    reviewedQuote: buildRequestQuote("rosa-ceremonial", "tul-floral", ["novi-rsvp"]),
  };
}

describe("public request commercial evidence", () => {
  it("persists once under concurrent submission, isolates production and freezes the reviewed quote", async () => {
    const request = input();
    const results = await Promise.all([submitServiceRequest(request), submitServiceRequest(request)]);
    for (const result of results) expect(result).toMatchObject({ success: true, data: { reference: createRequestReference(request.idempotencyKey), quote: request.reviewedQuote } });
    const service = serviceClient();
    const rows = await service.from("service_requests").select("id,commercial_snapshot,project_id,event_id,status").eq("contact_value", request.contactValue);
    expect(rows.error).toBeNull();
    expect(rows.data).toHaveLength(1);
    const row = rows.data![0];
    expect(row).toMatchObject({ commercial_snapshot: request.reviewedQuote, project_id: null, event_id: null, status: "new" });
    expect((await service.from("request_intakes").select("request_id").eq("request_id", row.id)).data).toEqual([]);
    expect(await submitServiceRequest({ ...request, reviewedQuote: { ...request.reviewedQuote, total: 1 } })).toMatchObject({ success: true, data: { quote: request.reviewedQuote } });
    expect((await service.from("service_requests").update({ commercial_snapshot: { ...request.reviewedQuote, total: 1 } }).eq("id", row.id)).error?.message).toContain("immutable");
    expect((await (await adminClient()).from("service_requests").update({ internal_notes: "Revisión manual" }).eq("id", row.id)).error).toBeNull();
    for (const client of [anonClient(), await plainUserClient()]) {
      expect((await client.from("service_requests").select("commercial_snapshot").eq("id", row.id)).data ?? []).toEqual([]);
      expect((await client.from("service_requests").insert({ commercial_snapshot: request.reviewedQuote })).error).not.toBeNull();
    }
  });
  it("rejects unreviewed prices and retains null evidence for legacy intake", async () => {
    const request = input();
    expect(await submitServiceRequest({ ...request, reviewedQuote: { ...request.reviewedQuote, total: 1 } })).toMatchObject({ success: false, code: "QUOTE_REVIEW_REQUIRED" });
    expect((await serviceClient().from("service_requests").select("id").eq("contact_value", request.contactValue)).data).toEqual([]);
    const legacy = { ...request, familySlug: undefined, variantSlug: undefined, reviewedQuote: undefined, requestedAddons: [] };
    expect(await submitServiceRequest(legacy)).toMatchObject({ success: true, data: { quote: null } });
    expect((await serviceClient().from("service_requests").select("commercial_snapshot").eq("contact_value", request.contactValue).single()).data).toEqual({ commercial_snapshot: null });
  });
});

vi.mock("@/lib/analytics/capi-immediate", () => ({ scheduleCapiEvent: vi.fn() }));
