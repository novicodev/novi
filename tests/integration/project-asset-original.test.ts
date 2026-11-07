import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { adminClient, anonClient, plainUserClient, serviceClient } from "./helpers";
import { createFixtureProject } from "./project-fixtures";
vi.mock("server-only", () => ({}));
const factories = vi.hoisted(() => ({ session: vi.fn(), service: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: factories.session, createServiceRoleClient: factories.service }));
import { getProjectAssetOriginal, listProjectAssets } from "@/lib/actions/project-assets";
import { uploadRecoverableAsset } from "@/lib/storage/project-asset-recovery";

const db = serviceClient();
let project: string;
let order: string;
let customer: string;
let assetId: string;
let path: string;
describe("administrative original access against local Auth and Storage", () => {
  beforeAll(async () => {
    project = (await createFixtureProject(db, "original72")).id;
    const row = await db.from("projects").select("order_id,customer_id").eq("id", project).single();
    order = row.data!.order_id; customer = row.data!.customer_id;
    assetId = crypto.randomUUID(); path = `projects/${project}/assets/${assetId}.png`;
    const result = await uploadRecoverableAsset(db, { id: assetId, project_id: project, storage_path: path, filename: "original.png", mime_type: "image/png", byte_size: 9, purpose: "reference" }, Buffer.from("synthetic"));
    expect(result.success).toBe(true);
    factories.service.mockReturnValue(db);
  });
  afterAll(async () => {
    if (path) await db.storage.from("project-assets").remove([path]);
    if (project) { await db.from("project_assets").delete().eq("project_id", project); await db.from("projects").delete().eq("id", project); }
    if (order) await db.from("orders").delete().eq("id", order);
    if (customer) await db.from("customers").delete().eq("id", customer);
  });
  it("denies real anonymous and non-admin sessions", async () => {
    for (const session of [anonClient(), await plainUserClient()]) {
      factories.session.mockResolvedValue(session);
      expect(await getProjectAssetOriginal(project, assetId)).toMatchObject({ success: false, code: "UNAUTHORIZED" });
    }
  });
  it("admin reads original bytes through a short-lived signed URL", async () => {
    factories.session.mockResolvedValue(await adminClient());
    const result = await getProjectAssetOriginal(project, assetId, true);
    expect(result.success).toBe(true);
    if (!result.success) throw new Error(result.error);
    const response = await fetch(result.data.url);
    expect(response.ok).toBe(true);
    expect(await response.text()).toBe("synthetic");
    const token = new URL(result.data.url).searchParams.get("token")!;
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    expect(payload.exp - payload.iat).toBeLessThanOrEqual(61);
  });
  it("denies another project and financial originals", async () => {
    factories.session.mockResolvedValue(await adminClient());
    expect(await getProjectAssetOriginal(crypto.randomUUID(), assetId)).toMatchObject({ success: false, code: "NOT_FOUND" });
    expect((await db.from("project_assets").update({ purpose: "payment_receipt" }).eq("id", assetId)).error).toBeNull();
    expect(await getProjectAssetOriginal(project, assetId)).toMatchObject({ success: false, code: "NOT_FOUND" });
    const listed = await listProjectAssets(project);
    expect(listed.success && listed.data).toEqual([]);
  });
  it("denies an original whose operation is pending", async () => {
    factories.session.mockResolvedValue(await adminClient());
    expect((await db.from("project_assets").update({ purpose: "reference" }).eq("id", assetId)).error).toBeNull();
    expect((await db.from("project_asset_operations").update({ state: "deleting" }).eq("id", assetId)).error).toBeNull();
    expect(await getProjectAssetOriginal(project, assetId)).toMatchObject({ success: false, code: "OPERATION_PENDING" });
  });
});
