import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
vi.mock("server-only", () => ({}));
import { loadProjectCommercialAccess } from "./project-access";

function client(grants: unknown[], error: unknown = null) {
  return { from: (table: string) => ({ select: () => ({ eq: () => table === "projects" ? { maybeSingle: async () => ({ data: { project_mode: "shared-runtime", onboarding_flow: "catalog-production-v1", catalog_design_id: "rosa-ceremonial", packages: { capabilities: ["dress_code"] } }, error: null }) } : Promise.resolve({ data: grants, error }) }) }) } as unknown as SupabaseClient;
}
describe("project commercial access", () => {
  it("uses the catalog resolver for package plus additional grants", async () => {
    const access = await loadProjectCommercialAccess(client([{ entitlement: "gallery", source: "addon" }, { entitlement: "music", source: "manual-grant" }]), "project");
    expect(access.onboardingCapabilities).toEqual(expect.arrayContaining(["dress_code", "photos", "gallery", "music"]));
    expect(access).toMatchObject({ catalogDesignId: "rosa-ceremonial", production: true });
    expect(access.provenance.gallery).toEqual(["addon"]);
  });
  it("fails closed on unreadable grants and contradictory RSVP entitlements", async () => {
    await expect(loadProjectCommercialAccess(client([], new Error("unavailable")), "project")).rejects.toThrow("unavailable");
    await expect(loadProjectCommercialAccess(client([{ entitlement: "whatsappRsvp", source: "addon" }, { entitlement: "noviRsvp", source: "addon" }]), "project")).rejects.toThrow("Invalid commercial access");
  });
});
