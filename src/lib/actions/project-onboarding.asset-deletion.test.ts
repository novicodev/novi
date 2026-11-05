import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  projectId: "11111111-1111-4111-8111-111111111111",
  assetId: "22222222-2222-4222-8222-222222222222",
  purpose: "payment_receipt" as string | null,
  path: "",
  intent: null as string | null,
  status: "active",
  readError: false,
  accessError: false,
  ready: true,
  commercialError: false,
  steps: [] as string[],
  removed: [] as string[][],
  assetProject: "11111111-1111-4111-8111-111111111111",
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/commercial/project-access", () => ({
  loadProjectCommercialAccess: vi.fn(async () => { if (fixture.commercialError) throw new Error("unavailable"); return { entitlements: [] }; }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createServiceRoleClient: () => ({
    rpc: async (name: string) => {
      if (name === "begin_project_asset_delete") return { data: { id: fixture.assetId, project_id: fixture.projectId, state: "deleting", metadata: { storage_path: fixture.path, purpose: fixture.purpose } }, error: null };
      if (name === "finish_project_asset_delete") { fixture.steps.push("db-delete"); return { data: null, error: null }; }
      return { data: fixture.ready, error: null };
    },
    from: (table: string) => {
      let deleting = false;
      const query = {
        select: () => query,
        eq: () => query,
        or: () => query,
        delete: () => { deleting = true; return query; },
        maybeSingle: async () => ({ data: table === "project_onboarding_access"
          ? { id: "access", project_id: fixture.projectId, status: fixture.status, revision: 0 }
          : { id: fixture.assetId, project_id: fixture.assetProject,
              storage_path: fixture.path,
              purpose: fixture.purpose, asset_intent: fixture.intent }, error: (table === "project_assets" ? fixture.readError : fixture.accessError) ? { message: "read failed" } : null }),
        then: (resolve: (value: unknown) => unknown) => {
          if (deleting) fixture.steps.push("db-delete");
          return Promise.resolve(resolve({ error: null }));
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

beforeEach(() => {
  fixture.steps = []; fixture.removed = [];
  fixture.assetProject = fixture.projectId;
  fixture.purpose = "reference";
  fixture.path = `${fixture.projectId}/assets/synthetic.png`;
  fixture.intent = null;
  fixture.status = "active"; fixture.readError = false; fixture.accessError = false;
  fixture.ready = true; fixture.commercialError = false;
});

async function remove() {
  return deleteProjectOnboardingAsset({ token: crypto.randomUUID().repeat(2), assetId: fixture.assetId });
}
function expectUntouched() {
  expect(fixture.removed).toEqual([]);
  expect(fixture.steps).toEqual([]);
}
describe("creative asset deletion authorization", () => {
  it.each(["payment_receipt", "unknown", "", undefined])("rejects purpose %s before any mutation", async (purpose) => {
    fixture.purpose = purpose as string;
    expect(await remove()).toMatchObject({ success: false, code: "NOT_FOUND" });
    expectUntouched();
  });
  it("rejects another project's asset", async () => {
    fixture.assetProject = crypto.randomUUID();
    expect(await remove()).toMatchObject({ success: false, code: "NOT_FOUND" });
    expectUntouched();
  });
  it.each(["revoked", "completed"])("rejects %s access", async (status) => {
    fixture.status = status;
    expect(await remove()).toMatchObject({ success: false, code: "NOT_FOUND" });
    expectUntouched();
  });
  it.each(["readError", "accessError", "commercialError"] as const)("fails closed on %s", async (key) => {
    fixture.purpose = "reference"; fixture[key] = true;
    expect(await remove()).toMatchObject({ success: false });
    expectUntouched();
  });
  it.each(["gallery", "audio"])("rejects missing entitlement for %s before any mutation", async (intent) => {
    fixture.purpose = "invitation"; fixture.intent = intent;
    fixture.path = `projects/${fixture.projectId}/assets/synthetic.png`;
    expect(await remove()).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expectUntouched();
  });
  it("rejects unavailable commercial access", async () => {
    fixture.ready = false;
    expect(await remove()).toMatchObject({ success: false, code: "NOT_FOUND" });
    expectUntouched();
  });
  it.each(["other/assets/photo.png", "../photo.png", "projects/other/assets/photo.png"])("rejects uncontained path %s", async (path) => {
    fixture.purpose = "reference"; fixture.path = path;
    expect(await remove()).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expectUntouched();
  });
  it.each([null, "invitation", "reference"])("rejects receipt namespace even with purpose %s", async (purpose) => {
    fixture.purpose = purpose;
    fixture.path = `${fixture.projectId}/payment-receipts/synthetic.png`;
    expect(await remove()).toMatchObject({ success: false });
    expectUntouched();
  });
  it.each(["jpg", "jpeg", "webp", "gif", "mp3", "m4a", "ogg", "pdf"])("allows admitted creative format %s", async (extension) => {
    fixture.purpose = "reference";
    fixture.path = `${fixture.projectId}/assets/synthetic.${extension}`;
    expect(await remove()).toMatchObject({ success: true });
    expect(fixture.removed).toEqual([[fixture.path]]);
  });
  for (const purpose of [null, "invitation", "reference"]) {
    for (const prefix of [fixture.projectId, `projects/${fixture.projectId}`]) {
      it(`deletes creative ${purpose} under ${prefix}`, async () => {
        fixture.purpose = purpose; fixture.path = `${prefix}/assets/synthetic.png`;
        expect(await remove()).toMatchObject({ success: true, data: { id: fixture.assetId } });
        expect(fixture.removed).toEqual([[fixture.path]]);
        expect(fixture.steps).toEqual(["storage-removed", "db-delete"]);
      });
    }
  }
});
