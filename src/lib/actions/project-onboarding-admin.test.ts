import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminGate, createServiceRoleClient } = vi.hoisted(() => ({
  requireAdminGate: vi.fn(), createServiceRoleClient: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient }));
import { convertServiceRequest } from "./project-onboarding-admin";

const input = {
  requestId: "11111111-1111-4111-8111-111111111111",
  expectedUpdatedAt: "2026-10-01T00:00:00Z",
  catalogDesignId: "cielo-floral",
  variantSlug: "cielo-luminoso",
  delivery: { destination: "astro", availabilityEvidence: "Synthetic fixture: every selected extra confirmed for this delivery." },
  agreedTotal: 100000, adjustmentReason: "Convenio comercial", paymentMode: "half",
  confirmedAddonIds: [],
  eventName: "Evento Alma",
};

describe("administrative addon confirmation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin" } });
  });

  function client(capabilities: string[] = [], eventType = "xv", intake: unknown = null) {
    const rpc = vi.fn().mockResolvedValue({ data: { project_id: "project", existing: false }, error: null });
    createServiceRoleClient.mockReturnValue({ rpc, from: (table: string) => {
      const query = { select: () => query, eq: () => query, maybeSingle: async () => ({
        data: table === "request_intakes" ? intake : { capabilities, event_type: eventType }, error: null,
      }) };
      return query;
    } });
    return rpc;
  }

  it("requires admin before resolving or persisting confirmed products", async () => {
    requireAdminGate.mockResolvedValue({ authorized: false, error: "Unauthorized", code: "UNAUTHORIZED" });
    expect(await convertServiceRequest({ ...input, confirmedAddonIds: ["music"] })).toMatchObject({ success: false, code: "UNAUTHORIZED" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("rejects internal capabilities passed as commercial product IDs", async () => {
    expect(await convertServiceRequest({ ...input, confirmedAddonIds: ["giftRegistry"] })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("confirms scope without grants or token issuance", async () => {
    const rpc = client();
    expect(await convertServiceRequest({ ...input, confirmedAddonIds: ["novi-rsvp"] })).toMatchObject({ success: true });
    expect(rpc).toHaveBeenCalledWith("confirm_base_invitation_request", expect.objectContaining({ p_confirmed_addons: ["novi-rsvp"], p_total: 100000, p_deposit: 50000, p_commercial_snapshot: expect.objectContaining({ calculatedTotal: 89800, agreedTotal: 100000, adjustmentReason: "Convenio comercial" }) }));
    expect(rpc.mock.calls[0][1]).not.toHaveProperty("p_token_hash");
    expect(rpc.mock.calls[0][1]).not.toHaveProperty("p_grants");
  });

  it("recalculates prices on the server and rejects client price metadata", async () => {
    const rpc = client();
    expect(await convertServiceRequest({ ...input, agreedTotal: null, confirmedAddonIds: ["music"] })).toMatchObject({ success: true });
    expect(rpc).toHaveBeenCalledWith("confirm_base_invitation_request", expect.objectContaining({ p_total: 69800, p_deposit: 34900, p_commercial_snapshot: expect.objectContaining({ basePrice: 59900, calculatedTotal: 69800, agreedTotal: 69800 }) }));
    expect(await convertServiceRequest({ ...input, calculatedTotal: 1 })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(await convertServiceRequest({ ...input, adjustmentReason: undefined })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
  });

  it("rejects grants labeled as addons outside the approved product allowlist", async () => {
    expect(await convertServiceRequest({ ...input, projectGrants: [{ entitlement: "giftRegistry", source: "addon" }] })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("derives the slug from the confirmed name and accepts a reviewed alternative", async () => {
    const rpc = client();
    await convertServiceRequest(input);
    expect(rpc).toHaveBeenLastCalledWith("confirm_base_invitation_request", expect.objectContaining({ p_slug: "evento-alma" }));
    await convertServiceRequest({ ...input, eventSlug: "alma-xv" });
    expect(rpc).toHaveBeenLastCalledWith("confirm_base_invitation_request", expect.objectContaining({ p_slug: "alma-xv" }));
  });

  it("rejects reserved or malformed alternatives before database access", async () => {
    for (const eventSlug of ["organizer", "request", "start", "invitaciones", "Boda de Alma", "ab", "a".repeat(61)]) {
      expect(await convertServiceRequest({ ...input, eventSlug })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    }
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("rejects a design incompatible with persisted request or intake before the close RPC", async () => {
    let rpc = client([], "boda");
    expect(await convertServiceRequest({ ...input, eventType: "xv" })).toMatchObject({ success: false });
    expect(await convertServiceRequest(input)).toMatchObject({ success: false, code: "DESIGN_INELIGIBLE" });
    expect(rpc).not.toHaveBeenCalled();
    rpc = client([], "xv", { revision: 1, status: "active", form_answers: { type: "boda" } });
    expect(await convertServiceRequest({ ...input, intakeRevision: 1 })).toMatchObject({ success: false, code: "DESIGN_INELIGIBLE" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["P0001", "Undeliverable commercial scope", "UNDELIVERABLE_SCOPE", "migración"],
    ["P0001", "Commercial revision conflict", "REVISION_CONFLICT", "la solicitud cambió"],
    ["P0001", "Intake revision conflict", "REVISION_CONFLICT", "el borrador del cliente cambió"],
    ["P0001", "Upload pending", "UPLOAD_PENDING", "una foto de la solicitud"],
    ["P0001", "Admin required", "DB_ERROR", "El pedido no se creó"],
    ["", "fetch failed", "DB_ERROR", "Recarga y revisa su estado"],
  ])("explains %s %s and logs the real reason", async (code, message, expected, text) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    client().mockResolvedValue({ data: null, error: { code, message, details: "Failing row contains (+573000000000)", hint: "private" } });
    expect(await convertServiceRequest({ ...input, confirmedAddonIds: ["music"] })).toEqual({ success: false, code: expected, error: expect.stringContaining(text) });
    expect(log).toHaveBeenCalledExactlyOnceWith("order_confirmation failed",
      { requestId: input.requestId, design: "cielo-floral", addons: ["music"], replay: false, code, message });
    log.mockRestore();
  });

  it("requires a reviewed commercial revision", async () => {
    expect(await convertServiceRequest({ ...input, expectedUpdatedAt: undefined })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });
});

describe("administrative activation evidence", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin" } });
  });
  function evidenceClient(failure?: string) {
    const rows: Record<string, unknown> = {
      projects: { slug: "event", order_id: "order", orders: failure === "orders" ? null : { total: null, deposit_amount: null, status: "draft", confirmed_addons: null, updated_at: input.expectedUpdatedAt } },
      service_requests: [{ status: "converted", requested_addons: ["novi-rsvp"] }],
    };
    const rpc = vi.fn(async (name: string) => ({ data: true, error: failure === name ? { message: "unavailable" } : null }));
    createServiceRoleClient.mockReturnValue({ rpc, from: (table: string) => {
      const result = { data: rows[table], error: failure === table ? { message: "unavailable" } : null };
      const query = { select: () => query, eq: () => query, maybeSingle: async () => result, then: (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve) };
      return query;
    } });
    return rpc;
  }
  it("uses canonical compatibility gates and preserves unknown commercial facts", async () => {
    const rpc = evidenceClient();
    const { getProjectActivationEvidence } = await import("./project-onboarding-admin");
    expect(await getProjectActivationEvidence(input.requestId)).toMatchObject({ success: true, data: { ready: true, guestAllowed: true, accepted: true, total: null, deposit: null, confirmedAddons: null, requestedAddons: ["novi-rsvp"] } });
    expect(rpc).toHaveBeenCalledWith("private_guest_management_allowed", { p_slug: "event" });
  });
  it.each(["projects", "orders", "service_requests", "onboarding_commercial_ready", "private_guest_management_allowed"])("does not turn %s read errors into missing access", async (table) => {
    evidenceClient(table);
    const { getProjectActivationEvidence } = await import("./project-onboarding-admin");
    expect(await getProjectActivationEvidence(input.requestId)).toMatchObject({ success: false, code: "DB_ERROR" });
  });
  it("checks admin and identifiers before privileged reads", async () => {
    const { getProjectActivationEvidence } = await import("./project-onboarding-admin");
    expect(await getProjectActivationEvidence("invalid")).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    requireAdminGate.mockResolvedValue({ authorized: false, error: "Admin required", code: "FORBIDDEN" });
    expect(await getProjectActivationEvidence(input.requestId)).toMatchObject({ success: false, code: "FORBIDDEN" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });
});
