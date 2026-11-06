import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { serviceClient, testEnv, anonClient, adminClient } from "./helpers";
import { createFixtureProject } from "./project-fixtures";
vi.mock("server-only", () => ({}));
import { uploadRecoverableAsset, deleteRecoverableAsset, pendingAssetOperations } from "@/lib/storage/project-asset-recovery";

const db = serviceClient();
let project: string;
let order: string;
let customer: string;
const paths: string[] = [];
const bytes = Buffer.from("synthetic recovery fixture");
const metadata = (extra: Record<string, unknown> = {}) => {
  const id = crypto.randomUUID();
  const storage_path = `${project}/assets/${id}.png`; paths.push(storage_path);
  return { id, project_id: project, storage_path, filename: "synthetic.png", mime_type: "image/png", byte_size: bytes.length, purpose: "reference", ...extra };
};
// Real client/server I/O except ONE explicitly failed boundary. 'after' loses
// the response after the real server commits; 'before' leaves it unexecuted.
function boundaryClient(path: string, when: "before" | "after" = "before") {
  let armed = true;
  const env = testEnv();
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false }, global: { fetch: async (input, init) => {
      const url = String(input);
      if (armed && url.includes(path)) {
        armed = false;
        if (when === "after") await fetch(input, init);
        return new Response(JSON.stringify({ message: "controlled boundary failure" }), { status: 503, headers: { "content-type": "application/json" } });
      }
      return fetch(input, init);
    } },
  });
}
async function groundTruth(m: ReturnType<typeof metadata>) {
  const row = await db.from("project_assets").select("id").eq("id", m.id).maybeSingle(); expect(row.error).toBeNull();
  const op = await db.from("project_asset_operations").select("state,metadata").eq("id", m.id).single(); expect(op.error).toBeNull();
  const object = await db.storage.from("project-assets").download(m.storage_path);
  return { row: row.data, op: op.data!, object };
}
beforeAll(async () => {
  project = (await createFixtureProject(db, "recovery337")).id;
  const row = await db.from("projects").select("order_id,customer_id").eq("id", project).single();
  order = row.data!.order_id; customer = row.data!.customer_id;
});
afterAll(async () => {
  if (paths.length) expect((await db.storage.from("project-assets").remove(paths)).error).toBeNull();
  if (project) {
    await db.from("project_assets").delete().eq("project_id", project);
    await db.from("projects").delete().eq("id", project); // cascades only this fixture's journal
  }
  if (order) await db.from("orders").delete().eq("id", order);
  if (customer) await db.from("customers").delete().eq("id", customer);
});

it("reservation failure writes no Storage object; lost reservation response is retryable", async () => {
  for (const phase of ["before", "after"] as const) {
    const m = metadata();
    expect(await uploadRecoverableAsset(boundaryClient("/rpc/reserve_project_asset_upload", phase), m, bytes)).toMatchObject({ success: false });
    expect((await db.storage.from("project-assets").download(m.storage_path)).error).not.toBeNull();
    expect(await uploadRecoverableAsset(db, m, bytes)).toMatchObject({ success: true });
    expect(await deleteRecoverableAsset(db, project, m.id)).toMatchObject({ success: true });
  }
});
it("Storage failure retains a pending reference visible for explicit cancellation", async () => {
  const m = metadata();
  expect(await uploadRecoverableAsset(boundaryClient("/storage/v1/object/project-assets/"), m, bytes)).toMatchObject({ success: false, code: "STORAGE_ERROR" });
  const truth = await groundTruth(m);
  expect(truth.row).toBeNull(); expect(truth.op.state).toBe("pending"); expect(truth.object.error).not.toBeNull();
  expect(await pendingAssetOperations(db, project)).toMatchObject({ success: true, data: expect.arrayContaining([expect.objectContaining({ id: m.id, recovery_state: "pending" })]) });
  expect(await deleteRecoverableAsset(db, project, m.id)).toMatchObject({ success: true });
});
it("lost Storage upload response verifies bytes and finishes without duplicating", async () => {
  const m = metadata();
  expect(await uploadRecoverableAsset(boundaryClient("/storage/v1/object/project-assets/", "after"), m, bytes)).toMatchObject({ success: true });
  expect((await groundTruth(m)).op.state).toBe("ready");
  expect(await deleteRecoverableAsset(db, project, m.id)).toMatchObject({ success: true });
});
it("SQL insert failure after upload keeps the exact object and retries after resolving the constraint", async () => {
  const hero = { purpose: "invitation", usage_consent_at: new Date().toISOString(), asset_intent: "hero", approved_alt: "Synthetic portrait" };
  const first = metadata(hero); const second = metadata(hero);
  expect(await uploadRecoverableAsset(db, first, bytes)).toMatchObject({ success: true });
  expect(await uploadRecoverableAsset(db, second, bytes)).toMatchObject({ success: false, code: "DB_ERROR" });
  const truth = await groundTruth(second);
  expect(truth.row).toBeNull(); expect(truth.op.state).toBe("pending"); expect(truth.object.error).toBeNull();
  expect(truth.op.metadata.storage_path).toBe(second.storage_path);
  expect(await deleteRecoverableAsset(db, project, first.id)).toMatchObject({ success: true });
  expect(await uploadRecoverableAsset(db, second, bytes)).toMatchObject({ success: true });
  expect(await deleteRecoverableAsset(db, project, second.id)).toMatchObject({ success: true });
});
it("double upload and lost finalization response converge to one asset and one object", async () => {
  const m = metadata();
  const results = await Promise.all([uploadRecoverableAsset(boundaryClient("/rpc/finalize_project_asset_upload", "after"), m, bytes), uploadRecoverableAsset(db, m, bytes)]);
  expect(results.some((r) => r.success)).toBe(true);
  expect(await uploadRecoverableAsset(db, m, bytes)).toMatchObject({ success: true });
  const truth = await groundTruth(m); expect(truth.row?.id).toBe(m.id); expect(truth.op.state).toBe("ready"); expect(truth.object.error).toBeNull();
  const listed = await db.storage.from("project-assets").list(`${project}/assets`, { search: m.id }); expect(listed.data).toHaveLength(1);
  expect(await deleteRecoverableAsset(db, project, m.id)).toMatchObject({ success: true });
});
it("Storage/SQL delete failures preserve references and repeated deletes converge, including lost replies", async () => {
  for (const [boundary, phase] of [["/storage/v1/object/project-assets", "before"], ["/rpc/finish_project_asset_delete", "before"], ["/rpc/finish_project_asset_delete", "after"]] as const) {
    const m = metadata(); expect(await uploadRecoverableAsset(db, m, bytes)).toMatchObject({ success: true });
    expect(await deleteRecoverableAsset(boundaryClient(boundary, phase), project, m.id)).toMatchObject({ success: false });
    const truth = await groundTruth(m); expect(truth.op.metadata.storage_path).toBe(m.storage_path);
    if (boundary.includes("storage")) { expect(truth.row).not.toBeNull(); expect(truth.object.error).toBeNull(); }
    const results = await Promise.all([deleteRecoverableAsset(db, project, m.id), deleteRecoverableAsset(db, project, m.id)]);
    expect(results.every((r) => r.success)).toBe(true);
    const final = await groundTruth(m); expect(final.row).toBeNull(); expect(final.object.error).not.toBeNull(); expect(final.op.state).toBe("deleted");
    expect(await uploadRecoverableAsset(db, m, bytes)).toMatchObject({ success: false, code: "OPERATION_DELETED" });
  }
});
it("a late upload after deletion cannot finalize and failed cleanup remains recoverable", async () => {
  const m = metadata();
  const reserve = await db.rpc("reserve_project_asset_upload", { p_id: m.id, p_project_id: project, p_metadata: m, p_fingerprint: "synthetic", p_limit: null }); expect(reserve.error).toBeNull();
  expect(await deleteRecoverableAsset(db, project, m.id)).toMatchObject({ success: true });
  expect((await db.storage.from("project-assets").upload(m.storage_path, bytes, { contentType: "image/png" })).error).toBeNull();
  const finalized = await db.rpc("finalize_project_asset_upload", { p_id: m.id, p_project_id: project }); expect(finalized.data).toBe("deleted");
  expect(await deleteRecoverableAsset(boundaryClient("/storage/v1/object/project-assets"), project, m.id)).toMatchObject({ success: false });
  expect((await groundTruth(m)).op.state).toBe("deleting");
  expect(await deleteRecoverableAsset(db, project, m.id)).toMatchObject({ success: true });
  expect((await groundTruth(m)).object.error).not.toBeNull();
});
it("cannot reuse an operation for other bytes, a foreign project, an existing legacy ID or a receipt", async () => {
  const m = metadata(); expect(await uploadRecoverableAsset(db, m, bytes)).toMatchObject({ success: true });
  expect(await uploadRecoverableAsset(db, m, Buffer.from("changed"))).toMatchObject({ success: false });
  expect(await deleteRecoverableAsset(db, crypto.randomUUID(), m.id)).toMatchObject({ success: false });
  expect((await groundTruth(m)).object.error).toBeNull();
  const receipt = metadata({ purpose: "payment_receipt" });
  expect((await db.from("project_assets").insert(receipt)).error).toBeNull();
  expect(await uploadRecoverableAsset(db, { ...receipt, purpose: "reference" }, bytes)).toMatchObject({ success: false });
  expect(await deleteRecoverableAsset(db, project, receipt.id)).toMatchObject({ success: false });
  expect((await db.from("project_assets").select("id").eq("id", receipt.id).single()).data?.id).toBe(receipt.id);
  expect(await deleteRecoverableAsset(db, project, m.id)).toMatchObject({ success: true });
});
it("serializes the five-file limit across concurrent reservations and permits retries at capacity", async () => {
  const files = Array.from({ length: 6 }, () => metadata());
  const results = await Promise.all(files.map((m) => uploadRecoverableAsset(boundaryClient("/storage/v1/object/project-assets/"), m, bytes, 5)));
  expect(results.filter((r) => !r.success && r.code === "ASSET_LIMIT")).toHaveLength(1);
  const pending = await pendingAssetOperations(db, project);
  expect(pending.success && pending.data).toHaveLength(5);
  const reserved = files.filter((_, index) => !results[index].success && results[index].code !== "ASSET_LIMIT");
  expect(await uploadRecoverableAsset(db, reserved[0], bytes, 5)).toMatchObject({ success: true });
  expect(await uploadRecoverableAsset(db, reserved[0], bytes, 5)).toMatchObject({ success: true });
  for (const m of reserved) expect(await deleteRecoverableAsset(db, project, m.id)).toMatchObject({ success: true });
});
it("journal and recovery RPCs are unavailable to anon and authenticated admin clients", async () => {
  for (const client of [anonClient(), await adminClient()]) {
    expect((await client.from("project_asset_operations").select("*")).error).not.toBeNull();
    expect((await client.rpc("reserve_project_asset_upload", { p_id: crypto.randomUUID(), p_project_id: project, p_metadata: {}, p_fingerprint: "test", p_limit: null })).error).not.toBeNull();
    for (const name of ["finalize_project_asset_upload", "begin_project_asset_delete", "finish_project_asset_delete"]) {
      expect((await client.rpc(name, { p_id: crypto.randomUUID(), p_project_id: project })).error).not.toBeNull();
    }
  }
});
