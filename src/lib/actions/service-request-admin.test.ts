import { beforeEach, describe, expect, it, vi } from "vitest";

const { getAuthorizedClient, createServiceRoleClient } = vi.hoisted(() => ({
  getAuthorizedClient: vi.fn(),
  createServiceRoleClient: vi.fn(),
}));
vi.mock("@/lib/auth/authorization", () => ({ getAuthorizedClient }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient }));

import {
  addInternalNote,
  associateServiceRequestEvent,
  createServiceRequestAsAdmin,
  getServiceRequest,
  listServiceRequests,
  qualifyServiceRequest,
  updateServiceRequestStatus,
} from "./service-request-admin";

function clientFor(result: { data?: unknown; error?: unknown }) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    in: vi.fn(() => query),
    order: vi.fn(() => query),
    maybeSingle: vi.fn(async () => result),
    update: vi.fn(() => query),
    then: (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve),
  };
  return { from: vi.fn(() => query), query };
}

describe("service request admin actions", () => {
  beforeEach(() => getAuthorizedClient.mockReset());

  it("rejects anonymous callers before listing or mutating", async () => {
    getAuthorizedClient.mockResolvedValue(null);

    expect(await listServiceRequests()).toEqual({ success: false, code: "UNAUTHORIZED" });
    expect(await updateServiceRequestStatus("r1", "contacted")).toEqual({ success: false, code: "UNAUTHORIZED" });
    expect(await addInternalNote("r1", "follow up")).toEqual({ success: false, code: "UNAUTHORIZED" });
    expect(await associateServiceRequestEvent("r1", "e1")).toEqual({ success: false, code: "UNAUTHORIZED" });
  });

  it("lists requests and returns detail without event draft data", async () => {
    const client = clientFor({ data: [{ id: "r1", public_ref: "sol-a", status: "new" }], error: null });
    getAuthorizedClient.mockResolvedValue(client);

    expect(await listServiceRequests()).toEqual({ success: true, data: [{ id: "r1", public_ref: "sol-a", status: "new" }] });
    const detailClient = clientFor({ data: { id: "r1", message: "brief", event_id: null }, error: null });
    getAuthorizedClient.mockResolvedValue(detailClient);
    expect(await getServiceRequest("r1")).toEqual({ success: true, data: { id: "r1", message: "brief", event_id: null } });
  });

  it("qualifies only an open request that nobody changed, and returns its new revision", async () => {
    const id = "6e5f7f0c-7f55-4f3c-9d2f-0d6a5d0f4a11", read = "2026-12-29T22:00:00.123456+00:00";
    const client = clientFor({ data: { updated_at: "2026-12-29T22:05:00.654321+00:00" }, error: null });
    getAuthorizedClient.mockResolvedValue(client);
    expect(await qualifyServiceRequest(id, read)).toEqual({ success: true, data: { updatedAt: "2026-12-29T22:05:00.654321+00:00" } });
    expect(client.query.update).toHaveBeenCalledExactlyOnceWith({ status: "qualified" });
    expect(client.query.eq).toHaveBeenCalledWith("updated_at", read);
    expect(client.query.in).toHaveBeenCalledWith("status", ["new", "contacted"]);

    getAuthorizedClient.mockResolvedValue(clientFor({ data: null, error: null }));
    expect(await qualifyServiceRequest(id, read)).toEqual({ success: false, code: "NOT_FOUND" });
    expect(await qualifyServiceRequest(id, "ayer")).toEqual({ success: false, code: "VALIDATION_ERROR" });
    getAuthorizedClient.mockResolvedValue(null);
    expect(await qualifyServiceRequest(id, read)).toEqual({ success: false, code: "UNAUTHORIZED" });
  });

  it("updates status, notes, and event association without draft_config", async () => {
    const client = clientFor({ data: { id: "r1" }, error: null });
    getAuthorizedClient.mockResolvedValue(client);

    expect(await updateServiceRequestStatus("r1", "qualified")).toMatchObject({ success: true });
    expect(await addInternalNote("r1", "Llamar el lunes")).toMatchObject({ success: true });
    expect(await associateServiceRequestEvent("r1", "e1")).toMatchObject({ success: true });
    expect(client.query.update).toHaveBeenNthCalledWith(1, { status: "qualified" });
    expect(client.query.update).toHaveBeenNthCalledWith(2, { internal_notes: "Llamar el lunes" });
    expect(client.query.update).toHaveBeenNthCalledWith(3, { event_id: "e1" });
    expect(client.query.update.mock.calls.flat()).not.toContain("draft_config");
  });

  it("rejects invalid statuses and blank notes without database work", async () => {
    const client = clientFor({ data: null, error: null });
    getAuthorizedClient.mockResolvedValue(client);

    expect(await updateServiceRequestStatus("r1", "archived")).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(await addInternalNote("r1", "  ")).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(client.query.update).not.toHaveBeenCalled();
  });
});

describe("createServiceRequestAsAdmin", () => {
  const validInput = {
    contactName: "Ana Pérez",
    contactChannel: "whatsapp" as const,
    contactValue: "+54 9 11 5555-0101",
    eventType: "boda" as const,
    eventDate: "2030-06-15",
    message: "Lead telefónico",
  };

  function authorizedClient() {
    const query = {
      select: vi.fn(() => query),
      eq: vi.fn(() => query),
      order: vi.fn(() => query),
      maybeSingle: vi.fn(async () => ({ data: null, error: null })),
      update: vi.fn(() => query),
      then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(resolve as never),
    };
    // For update().eq() chain, make thenable resolve to success
    (query as unknown as Record<string, unknown>).then = undefined;
    const from = vi.fn(() => ({
      update: vi.fn(() => ({
        eq: vi.fn(async () => ({ error: null })),
      })),
      select: vi.fn(() => query),
      eq: vi.fn(() => query),
      order: vi.fn(() => query),
    }));
    return { from, query };
  }

  function serviceRoleClient(insertResult: { data?: unknown; error?: unknown }) {
    return {
      from: vi.fn(() => ({
        insert: vi.fn(() => ({
          select: vi.fn(() => ({
            single: vi.fn(async () => insertResult),
          })),
        })),
      })),
    };
  }

  beforeEach(() => {
    vi.stubEnv("SERVICE_REQUEST_HMAC_SECRET", "test-only-secret-with-enough-entropy");
    getAuthorizedClient.mockReset();
    createServiceRoleClient.mockReset();
  });

  it("rejects unauthenticated admin", async () => {
    getAuthorizedClient.mockResolvedValue(null);
    expect(await createServiceRequestAsAdmin(validInput)).toEqual({ success: false, code: "UNAUTHORIZED" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("creates with generated public_ref and returns id", async () => {
    const authClient = authorizedClient();
    getAuthorizedClient.mockResolvedValue(authClient);
    createServiceRoleClient.mockReturnValue(serviceRoleClient({ data: { id: "r1", public_ref: "sol-abc123def456" }, error: null }));

    const result = await createServiceRequestAsAdmin(validInput);
    expect(result).toEqual({ success: true, data: { id: "r1", public_ref: "sol-abc123def456" } });
    // Verify insert was called with admin source
    const insertMock = (createServiceRoleClient.mock.results[0].value as { from: ReturnType<typeof vi.fn> }).from.mock.results[0].value.insert;
    const insertedPayload = insertMock.mock.calls[0][0] as Record<string, unknown>;
    expect(insertedPayload.source).toBe("admin");
    expect(insertedPayload.contact_name).toBe("Ana Pérez");
    expect((insertedPayload.public_ref as string)).toMatch(/^sol-[a-f0-9]{12}$/);
    expect((insertedPayload.idempotency_hash as string)).toMatch(/^[a-f0-9]{64}$/);
  });

  it("updates status when qualified is requested", async () => {
    const updateEq = vi.fn(async () => ({ error: null }));
    const authClient = {
      from: vi.fn(() => ({
        update: vi.fn(() => ({ eq: updateEq })),
      })),
    };
    getAuthorizedClient.mockResolvedValue(authClient);
    createServiceRoleClient.mockReturnValue(serviceRoleClient({ data: { id: "r1", public_ref: "sol-abc123def456" }, error: null }));

    const result = await createServiceRequestAsAdmin({ ...validInput, status: "qualified" });
    expect(result.success).toBe(true);
    expect(updateEq).toHaveBeenCalledWith("id", "r1");
    const updateCall = (authClient.from as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(updateCall).toBe("service_requests");
  });

  it("returns VALIDATION_ERROR for invalid input without DB call", async () => {
    const authClient = authorizedClient();
    getAuthorizedClient.mockResolvedValue(authClient);
    createServiceRoleClient.mockReturnValue(serviceRoleClient({ data: null, error: null }));

    expect(await createServiceRequestAsAdmin({ ...validInput, contactChannel: "whatsapp", contactValue: "bad" })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(await createServiceRequestAsAdmin({ ...validInput, contactName: "<script>" })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("returns DB_ERROR when insert fails", async () => {
    const authClient = authorizedClient();
    getAuthorizedClient.mockResolvedValue(authClient);
    createServiceRoleClient.mockReturnValue(serviceRoleClient({ data: null, error: { code: "PGRST500" } }));

    expect(await createServiceRequestAsAdmin(validInput)).toMatchObject({ success: false, code: "DB_ERROR" });
  });

  it("returns CONFIGURATION_ERROR when HMAC secret missing", async () => {
    vi.stubEnv("SERVICE_REQUEST_HMAC_SECRET", "");
    const authClient = authorizedClient();
    getAuthorizedClient.mockResolvedValue(authClient);

    expect(await createServiceRequestAsAdmin(validInput)).toMatchObject({ success: false, code: "CONFIGURATION_ERROR" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });
});
