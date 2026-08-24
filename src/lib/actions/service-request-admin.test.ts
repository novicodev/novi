import { beforeEach, describe, expect, it, vi } from "vitest";

const { getAuthorizedClient } = vi.hoisted(() => ({ getAuthorizedClient: vi.fn() }));
vi.mock("@/lib/auth/authorization", () => ({ getAuthorizedClient }));

import {
  addInternalNote,
  associateServiceRequestEvent,
  getServiceRequest,
  listServiceRequests,
  updateServiceRequestStatus,
} from "./service-request-admin";

function clientFor(result: { data?: unknown; error?: unknown }) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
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
