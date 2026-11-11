import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultRosaSettings } from "./productionSettings";
const { authorized, service, rpc } = vi.hoisted(() => ({ authorized: vi.fn(), service: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth/authorization", () => ({ getAuthorizedClient: authorized }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: service }));
const projectId = "11111111-1111-4111-8111-111111111111";
describe("production settings server boundary", () => {
  beforeEach(() => { vi.resetAllMocks(); service.mockReturnValue({ rpc }); });
  it("rejects untrusted settings before reading persistence", async () => {
    const { saveProjectProductionSettings } = await import("./productionActions");
    expect(await saveProjectProductionSettings(projectId, 0, { ...defaultRosaSettings(), css: "free" })).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(authorized).not.toHaveBeenCalled();
  });
  it("requires admin access even for a valid recipe", async () => {
    authorized.mockResolvedValue(null);
    const { saveProjectProductionSettings } = await import("./productionActions");
    expect(await saveProjectProductionSettings(projectId, 0, defaultRosaSettings())).toMatchObject({ code: "UNAUTHORIZED" });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("passes the authenticated actor and expected revision to the atomic operation", async () => {
    authorized.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: { id: "actor" } }, error: null }) } });
    rpc.mockResolvedValue({ data: defaultRosaSettings(), error: null });
    const { saveProjectProductionSettings } = await import("./productionActions");
    expect(await saveProjectProductionSettings(projectId, 0, defaultRosaSettings())).toMatchObject({ success: true });
    expect(rpc).toHaveBeenCalledWith("save_project_production_settings", { p_project_id: projectId, p_actor_user_id: "actor", p_expected_revision: 0, p_settings: defaultRosaSettings() });
  });
  it("does not silently retry a concurrent revision conflict", async () => {
    authorized.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: { id: "actor" } }, error: null }) } });
    rpc.mockResolvedValue({ data: null, error: { message: "Production revision conflict" } });
    const { saveProjectProductionSettings } = await import("./productionActions");
    expect(await saveProjectProductionSettings(projectId, 0, defaultRosaSettings())).toMatchObject({ code: "CONFLICT" });
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("reports an unavailable schema without exposing SQL or offering a fallback", async () => {
    const client = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: { code: "42703", message: "production_settings missing" } }) }) }) }) };
    authorized.mockResolvedValue(client);
    const { getProjectProductionSettings } = await import("./productionActions");
    const result = await getProjectProductionSettings(projectId);
    expect(result).toMatchObject({ success: false, code: "CONFIGURATION_ERROR" });
    expect(JSON.stringify(result)).not.toContain("production_settings");
  });
  it("keeps legacy projects out of the production recipe panel", async () => {
    authorized.mockResolvedValue({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { project_mode: "legacy-template" }, error: null }) }) }) }) });
    const { getProjectProductionSettings } = await import("./productionActions");
    expect(await getProjectProductionSettings(projectId)).toEqual({ success: true, data: { status: "legacy" } });
  });
  it("identifies explicit Astro delivery without treating it as a Novi recipe", async () => {
    authorized.mockResolvedValue({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({
      data: { project_mode: "shared-runtime", catalog_design_id: "rosa-ceremonial", production_settings: null,
        orders: { commercial_snapshot: { delivery: { destination: "astro" } } } }, error: null,
    }) }) }) }) });
    const { getProjectProductionSettings } = await import("./productionActions");
    expect(await getProjectProductionSettings(projectId)).toEqual({ success: true, data: { status: "astro" } });
  });
  it("explains an incompatible confirmed variant", async () => {
    authorized.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: { id: "actor" } }, error: null }) } });
    rpc.mockResolvedValue({ data: null, error: { message: "Confirmed variant incompatible" } });
    const { saveProjectProductionSettings } = await import("./productionActions");
    expect(await saveProjectProductionSettings(projectId, 0, defaultRosaSettings())).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
  });
  it.each([["Admin required", "UNAUTHORIZED"], ["connection unavailable", "DB_ERROR"]])("distinguishes %s from a stale revision", async (message, code) => {
    authorized.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: { id: "actor" } }, error: null }) } });
    rpc.mockResolvedValue({ data: null, error: { message } });
    const { saveProjectProductionSettings } = await import("./productionActions");
    expect(await saveProjectProductionSettings(projectId, 0, defaultRosaSettings())).toMatchObject({ success: false, code });
  });

});
