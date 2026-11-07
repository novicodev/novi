vi.mock("server-only", () => ({}));
import { beforeAll, describe, expect, it, vi } from "vitest";
import { serviceClient, adminClient, testEnv } from "./helpers";
import { buildRequestQuote } from "@/lib/commercial/quote";
import { hashOnboardingToken } from "@/lib/onboarding/access";

const { actor } = vi.hoisted(() => ({ actor: { id: "" } }));
vi.mock("@/lib/supabase/server", async () => {
  const { serviceClient } = await import("./helpers");
  return { createServiceRoleClient: serviceClient };
});
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate: async () => ({ authorized: true, data: { user_id: actor.id } }) }));
vi.mock("@/lib/auth/authorization", async () => {
  const { adminClient } = await import("./helpers");
  return { getAuthorizedClient: adminClient };
});
import { submitServiceRequest } from "@/lib/actions/service-requests";
import { getServiceRequest } from "@/lib/actions/service-request-admin";
import { convertServiceRequest, activateProjectOnboarding } from "@/lib/actions/project-onboarding-admin";

beforeAll(async () => {
  process.env.SERVICE_REQUEST_HMAC_SECRET = testEnv().SERVICE_REQUEST_HMAC_SECRET;
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER = "573244196436";
  actor.id = (await (await adminClient()).auth.getUser()).data.user!.id;
});

describe("saved request → reviewed order → manual payment → private activation", () => {
  it("preserves quote/retry/admin evidence and gates insufficient, sufficient and corrected payment", async () => {
    const service = serviceClient();
    const quote = buildRequestQuote("rosa-ceremonial", "tul-floral", ["novi-rsvp"]);
    const input = { contactName: "Handoff fixture", contactChannel: "email", contactValue: `${crypto.randomUUID()}@novi.test`, eventType: "xv", eventDate: "2030-06-15", consent: true, idempotencyKey: crypto.randomUUID(), familySlug: quote.design.id, variantSlug: quote.variant.id, requestedAddons: ["novi-rsvp"], reviewedQuote: quote };
    const first = await submitServiceRequest(input);
    expect(first.success).toBe(true);
    if (!first.success) throw new Error(first.code);
    const message = new URL(first.data.whatsappUrl!).searchParams.get("text")!;
    expect(message).toContain("Rosa floral · Tul floral");
    expect(message).toContain("Gestión de invitados");
    expect(message).toContain("$89.800 COP");
    expect(message).not.toContain(input.contactValue);
    expect(await submitServiceRequest({ ...input, requestedAddons: [], reviewedQuote: { ...quote, total: 1 } })).toEqual(first);
    const row = await service.from("service_requests").select("id,updated_at").eq("public_ref", first.data.reference).single();
    expect(row.error).toBeNull();
    expect(await getServiceRequest(row.data!.id)).toMatchObject({ success: true, data: { commercial_snapshot: quote, source: "landing" } });
    const scope = { requestId: row.data!.id, eventName: input.contactName, catalogDesignId: quote.design.id, variantSlug: quote.variant.id, delivery: { destination: "novi", release: { implementationKey: "rosa-ceremonial", version: 1 } }, confirmedAddonIds: quote.addons.map((addon) => addon.id), paymentMode: "half", expectedUpdatedAt: row.data!.updated_at };
    expect(await convertServiceRequest(scope)).toMatchObject({ success: false });
    const qualified = await service.from("service_requests").update({ status: "qualified" }).eq("id", row.data!.id).select("updated_at").single();
    expect(qualified.error).toBeNull();
    const converted = await convertServiceRequest({ ...scope, expectedUpdatedAt: qualified.data!.updated_at });
    expect(converted.success).toBe(true);
    if (!converted.success) throw new Error(converted.error);
    const projectId = converted.data.projectId;
    const project = await service.from("projects").select("order_id").eq("id", projectId).single();
    const order = await service.from("orders").select("updated_at,total,commercial_snapshot").eq("id", project.data!.order_id).single();
    expect(order.data).toMatchObject({ total: quote.total, commercial_snapshot: { agreedTotal: quote.total, addons: quote.addons, payment: { mode: "half", amount: 44900 } } });
    expect((await service.from("project_onboarding_access").select("id").eq("project_id", projectId)).data).toEqual([]);
    expect((await service.from("project_entitlement_grants").select("entitlement").eq("project_id", projectId)).data).toEqual([]);
    const activate = () => activateProjectOnboarding({ projectId, expectedUpdatedAt: order.data!.updated_at });
    expect(await activate()).toMatchObject({ success: false, code: "ACTIVATION_REQUIRED" });
    async function pay(amount: number) {
      const operation = crypto.randomUUID();
      const path = `${projectId}/payment-receipts/${operation}.png`;
      const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      expect((await service.storage.from("project-assets").upload(path, bytes, { contentType: "image/png" })).error).toBeNull();
      const result = await service.rpc("register_manual_project_payment", { p_project_id: projectId, p_operation_id: operation, p_payload_hash: hashOnboardingToken(operation), p_storage_path: path, p_filename: "receipt.png", p_mime_type: "image/png", p_byte_size: bytes.length, p_amount: amount, p_payment_type: "deposit", p_method: "nequi", p_paid_at: new Date().toISOString(), p_reference: "Handoff fixture", p_notes: "Pago revisado manualmente", p_actor_user_id: actor.id }).single();
      expect(result.error).toBeNull();
      return (result.data as { payment_id: string }).payment_id;
    }
    await pay(44899);
    expect(await activate()).toMatchObject({ success: false });
    const paymentId = await pay(1);
    const activations = await Promise.all([activate(), activate()]);
    expect(activations.every((result) => result.success)).toBe(true);
    expect(activations.filter((result) => result.success && result.data.path)).toHaveLength(1);
    expect((await service.from("project_onboarding_access").select("id").eq("project_id", projectId)).data).toHaveLength(1);
    const corrected = await service.rpc("update_manual_project_payment", { p_project_id: projectId, p_payment_id: paymentId, p_expected_revision: 0, p_amount: 1, p_payment_type: "deposit", p_method: "nequi", p_status: "refunded", p_paid_at: new Date().toISOString(), p_reference: null, p_notes: null, p_correction_reason: "El pago fue devuelto fuera de Novi", p_actor_user_id: actor.id }).single();
    expect(corrected.error).toBeNull();
    expect((await service.rpc("onboarding_commercial_ready", { p_project_id: projectId })).data).toBe(false);
    expect((await service.from("service_requests").select("commercial_snapshot").eq("id", row.data!.id).single()).data?.commercial_snapshot).toEqual(quote);
  });
  it("persists the reference and evidence when the commercial number is missing", async () => {
    const previous = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
    delete process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
    try {
      const quote = buildRequestQuote("rosa-ceremonial", "tul-floral", []);
      const input = { contactName: "No-number fixture", contactChannel: "email", contactValue: `${crypto.randomUUID()}@novi.test`, eventType: "xv", consent: true, idempotencyKey: crypto.randomUUID(), familySlug: quote.design.id, variantSlug: quote.variant.id, requestedAddons: [], reviewedQuote: quote };
      const result = await submitServiceRequest(input);
      expect(result).toMatchObject({ success: true, data: { quote } });
      if (!result.success) throw new Error(result.code);
      expect(result.data.whatsappUrl).toBeUndefined();
      const saved = await serviceClient().from("service_requests").select("commercial_snapshot").eq("public_ref", result.data.reference).single();
      expect(saved.error).toBeNull();
      expect(saved.data!.commercial_snapshot).toEqual(quote);
    } finally { process.env.NEXT_PUBLIC_WHATSAPP_NUMBER = previous; }
  });

});

vi.mock("@/lib/analytics/capi-immediate", () => ({ scheduleCapiEvent: vi.fn() }));
