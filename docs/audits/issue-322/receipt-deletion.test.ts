// Diagnostic reproduction of main at feb5abd. These assertions describe the
// defect, not desired behavior. Move to negative regression coverage when fixed.
import { describe, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  projectId: "11111111-1111-4111-8111-111111111111",
  assetId: "22222222-2222-4222-8222-222222222222",
  steps: [] as string[],
  removed: [] as string[][],
  assetProject: "11111111-1111-4111-8111-111111111111",
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/commercial/project-access", () => ({
  loadProjectCommercialAccess: vi.fn(async () => ({ entitlements: [] })),
}));
vi.mock("@/lib/supabase/server", () => ({
  createServiceRoleClient: () => ({
    rpc: async () => ({ data: true, error: null }),
    from: (table: string) => {
      let deleting = false;
      const query = {
        select: () => query,
        eq: () => query,
        delete: () => { deleting = true; return query; },
        maybeSingle: async () => ({ data: table === "project_onboarding_access"
          ? { id: "access", project_id: fixture.projectId, status: "active", revision: 0 }
          : { id: fixture.assetId, project_id: fixture.assetProject,
              storage_path: `${fixture.projectId}/payment-receipts/synthetic.png`,
              purpose: "payment_receipt", asset_intent: null }, error: null }),
        then: (resolve: (value: unknown) => unknown) => {
          if (deleting) fixture.steps.push("db-delete-rejected-by-fk");
          return Promise.resolve(resolve({ error: { code: "23503", message: "foreign key violation" } }));
        },
      };
      return query;
    },
    storage: { from: () => ({ remove: async (paths: string[]) => {
      fixture.steps.push("storage-removed"); fixture.removed.push(paths);
      return { error: null };
    } }) },
  }),
}));

import { deleteProjectOnboardingAsset } from "@/lib/actions/project-onboarding";

describe("#322 diagnostic: receipt deletion boundary", () => {
  it("removes a same-project receipt object before the metadata FK rejects deletion", async () => {
    const result = await deleteProjectOnboardingAsset({ token: "synthetic-token-for-audit-only-00000001", assetId: fixture.assetId });
    expect(result).toMatchObject({ success: false, code: "DB_ERROR" });
    expect(fixture.removed).toEqual([[`${fixture.projectId}/payment-receipts/synthetic.png`]]);
    expect(fixture.steps).toEqual(["storage-removed", "db-delete-rejected-by-fk"]);
  });

  it("rejects a different project's asset before any Storage call", async () => {
    fixture.steps.length = 0; fixture.removed.length = 0;
    fixture.assetProject = "33333333-3333-4333-8333-333333333333";
    const result = await deleteProjectOnboardingAsset({ token: "synthetic-token-for-audit-only-00000002", assetId: fixture.assetId });
    expect(result).toMatchObject({ success: false, code: "NOT_FOUND" });
    expect(fixture.removed).toEqual([]);
  });
});
