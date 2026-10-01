import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminGate, createServiceRoleClient } = vi.hoisted(() => ({
  requireAdminGate: vi.fn(), createServiceRoleClient: vi.fn(),
}));
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient }));
import { convertServiceRequest } from "./project-onboarding-admin";

const input = {
  requestId: "11111111-1111-4111-8111-111111111111",
  packageId: "22222222-2222-4222-8222-222222222222",
  eventName: "Evento Alma",
};

describe("administrative addon confirmation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin" } });
  });

  function client(capabilities: string[] = []) {
    const rpc = vi.fn().mockResolvedValue({ data: { project_id: "project", existing: false }, error: null });
    createServiceRoleClient.mockReturnValue({ rpc, from: (table: string) => {
      const query = { select: () => query, eq: () => query, maybeSingle: async () => ({
        data: table === "packages" ? { capabilities } : { catalog_design_id: "cielo-floral", project_id: null }, error: null,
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

  it("combines approved products with explicit grants for the private conversion", async () => {
    const rpc = client();
    expect(await convertServiceRequest({ ...input, confirmedAddonIds: ["novi-rsvp"], projectGrants: [{ entitlement: "giftRegistry", source: "manual-grant" }] })).toMatchObject({ success: true });
    expect(rpc).toHaveBeenCalledWith("convert_catalog_request_to_project", expect.objectContaining({
      p_project_grants: [
        { entitlement: "giftRegistry", source: "manual-grant" },
        { entitlement: "noviRsvp", source: "addon" },
        { entitlement: "guestManagement", source: "addon" },
      ],
    }));
  });

  it("rejects grants labeled as addons outside the approved product allowlist", async () => {
    expect(await convertServiceRequest({ ...input, projectGrants: [{ entitlement: "giftRegistry", source: "addon" }] })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("rejects incompatible package and addon RSVP channels without conversion", async () => {
    const rpc = client(["whatsappRsvp"]);
    expect(await convertServiceRequest({ ...input, confirmedAddonIds: ["novi-rsvp"] })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(rpc).not.toHaveBeenCalled();
  });
});
