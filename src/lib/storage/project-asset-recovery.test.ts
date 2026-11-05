import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
vi.mock("server-only", () => ({}));
import { uploadRecoverableAsset, deleteRecoverableAsset, isCreativeAsset } from "./project-asset-recovery";

const project = crypto.randomUUID();
const id = crypto.randomUUID();
const metadata = { id, project_id: project, storage_path: `${project}/assets/${id}.png`, filename: "safe.png", purpose: "reference", mime_type: "image/png", byte_size: 4 };
const bytes = Buffer.from("safe");
let state: string;
let rpc: ReturnType<typeof vi.fn>;
let upload: ReturnType<typeof vi.fn>;
let remove: ReturnType<typeof vi.fn>;
let download: ReturnType<typeof vi.fn>;
let client: SupabaseClient;
beforeEach(() => {
  state = "pending";
  rpc = vi.fn(async (name: string) => {
    if (name === "reserve_project_asset_upload") return { data: { id, project_id: project, metadata, state }, error: null };
    if (name === "finalize_project_asset_upload") { state = "ready"; return { data: state, error: null }; }
    if (name === "begin_project_asset_delete") { state = "deleting"; return { data: { id, project_id: project, metadata, state }, error: null }; }
    state = "deleted"; return { data: null, error: null };
  });
  upload = vi.fn(async () => ({ error: null }));
  remove = vi.fn(async () => ({ error: null }));
  download = vi.fn(async () => ({ data: new Blob([bytes]), error: null }));
  client = { rpc, storage: { from: () => ({ upload, remove, download }) } } as unknown as SupabaseClient;
});

describe("durable asset recovery", () => {
  it("records a reference before bytes, then atomically finalizes metadata", async () => {
    expect(await uploadRecoverableAsset(client, metadata, bytes)).toMatchObject({ success: true });
    expect(rpc.mock.invocationCallOrder[0]).toBeLessThan(upload.mock.invocationCallOrder[0]);
    expect(upload.mock.invocationCallOrder[0]).toBeLessThan(rpc.mock.invocationCallOrder[1]);
  });
  it("never writes bytes when the reference cannot be persisted", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "unavailable" } });
    expect(await uploadRecoverableAsset(client, metadata, bytes)).toMatchObject({ success: false, code: "DB_ERROR" });
    expect(upload).not.toHaveBeenCalled();
  });
  it("retains the object and reference when final metadata fails instead of risking compensation", async () => {
    rpc.mockImplementationOnce(async () => ({ data: { id, project_id: project, metadata, state }, error: null }))
      .mockImplementationOnce(async () => ({ data: null, error: { message: "sql failed" } }));
    expect(await uploadRecoverableAsset(client, metadata, bytes)).toMatchObject({ success: false, code: "DB_ERROR" });
    expect(remove).not.toHaveBeenCalled();
    expect(state).toBe("pending");
    upload.mockResolvedValueOnce({ error: { message: "duplicate" } });
    expect(await uploadRecoverableAsset(client, metadata, bytes)).toMatchObject({ success: true });
  });
  it("verifies existing bytes after an ambiguous upload and rejects a mismatch", async () => {
    upload.mockResolvedValue({ error: { message: "lost response" } });
    download.mockResolvedValueOnce({ data: new Blob(["foreign bytes"]), error: null });
    expect(await uploadRecoverableAsset(client, metadata, bytes)).toMatchObject({ success: false, code: "STORAGE_ERROR" });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(remove).not.toHaveBeenCalled();
  });
  it("does not turn failed upload/read into absence or success", async () => {
    upload.mockResolvedValue({ error: { message: "offline" } });
    download.mockResolvedValue({ data: null, error: { message: "offline" } });
    expect(await uploadRecoverableAsset(client, metadata, bytes)).toMatchObject({ success: false, code: "STORAGE_ERROR" });
    expect(state).toBe("pending");
  });
  it("a lost finalize reply converges without a second Storage upload", async () => {
    rpc.mockImplementationOnce(async () => ({ data: { id, project_id: project, metadata, state }, error: null }))
      .mockImplementationOnce(async () => { state = "ready"; throw new Error("lost reply"); });
    expect(await uploadRecoverableAsset(client, metadata, bytes)).toMatchObject({ success: false });
    expect(await uploadRecoverableAsset(client, metadata, bytes)).toMatchObject({ success: true });
    expect(upload).toHaveBeenCalledTimes(1);
  });
  it("Storage delete failure does not finalize metadata deletion", async () => {
    remove.mockResolvedValueOnce({ error: { message: "offline" } });
    expect(await deleteRecoverableAsset(client, project, id)).toMatchObject({ success: false, code: "STORAGE_ERROR" });
    expect(state).toBe("deleting"); expect(rpc).toHaveBeenCalledTimes(1);
    expect(await deleteRecoverableAsset(client, project, id)).toMatchObject({ success: true });
  });
  it("SQL failure after remove is visible and retry completes with an absent object", async () => {
    rpc.mockImplementationOnce(async () => ({ data: { id, project_id: project, metadata, state: "deleting" }, error: null }))
      .mockImplementationOnce(async () => ({ data: null, error: { message: "sql failed" } }));
    expect(await deleteRecoverableAsset(client, project, id)).toMatchObject({ success: false, code: "DB_ERROR" });
    expect(await deleteRecoverableAsset(client, project, id)).toMatchObject({ success: true });
    expect(remove).toHaveBeenCalledTimes(2);
  });
  it("detects failed cleanup of a late upload after delete won the race", async () => {
    rpc.mockImplementationOnce(async () => ({ data: { id, project_id: project, metadata, state }, error: null }))
      .mockImplementationOnce(async () => { state = "deleting"; return { data: state, error: null }; });
    remove.mockResolvedValueOnce({ error: { message: "cleanup failed" } });
    expect(await uploadRecoverableAsset(client, metadata, bytes)).toMatchObject({ success: false, code: "STORAGE_ERROR" });
    expect(state).toBe("deleting");
    expect(await deleteRecoverableAsset(client, project, id)).toMatchObject({ success: true });
  });
  it.each(["deleting", "deleted"])("never resurrects %s operations", async (value) => {
    state = value;
    expect(await uploadRecoverableAsset(client, metadata, bytes)).toMatchObject({ success: false, code: "OPERATION_DELETED" });
    expect(upload).not.toHaveBeenCalled();
  });
  it("a retry cleans a late object even when a prior delete already finished", async () => {
    state = "deleted";
    remove.mockResolvedValueOnce({ error: { message: "cleanup failed" } });
    expect(await uploadRecoverableAsset(client, metadata, bytes)).toMatchObject({ success: false, code: "STORAGE_ERROR" });
    expect(state).toBe("deleting");
    expect(await uploadRecoverableAsset(client, metadata, bytes)).toMatchObject({ success: false, code: "OPERATION_DELETED" });
    expect(state).toBe("deleted");
    expect(upload).not.toHaveBeenCalled();
  });
  it("returns an error for a lost delete reply, then accepts a repeated delete", async () => {
    rpc.mockImplementationOnce(async () => ({ data: { id, project_id: project, metadata, state: "deleting" }, error: null }))
      .mockImplementationOnce(async () => { state = "deleted"; throw new Error("lost reply"); });
    expect(await deleteRecoverableAsset(client, project, id)).toMatchObject({ success: false, code: "RECOVERY_REQUIRED" });
    expect(await deleteRecoverableAsset(client, project, id)).toMatchObject({ success: true });
  });
  it.each(["payment_receipt", "unknown", undefined])("rejects purpose %s", (purpose) => {
    expect(isCreativeAsset(project, { ...metadata, purpose: purpose as string })).toBe(false);
  });
  it.each([`${project}/payment-receipts/x.png`, `other/assets/x.png`, `${project}/assets/../x.png`])("rejects path %s", (storage_path) => {
    expect(isCreativeAsset(project, { ...metadata, storage_path })).toBe(false);
  });
});
