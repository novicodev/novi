vi.mock("server-only", () => ({}));

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Slice 3 (task 3.3) — project asset metadata/storage actions.
 *
 * Spec: project-collaboration — "Project Asset Metadata".
 * - Assets belong to a project; metadata stores path, filename, MIME, size,
 *   timestamps. Paths contained under the project prefix (validateAssetPath).
 * - MIME/size enforced server-side BEFORE any write.
 * - Every upload has a durable reference before bytes; failed finalization
 *   retains that reference for retry or explicit cancellation.
 * - Invitation asset paths (events/{eventId}/...) remain unchanged — this
 *   action only writes under projects/{projectId}/... in project-assets.
 *
 * Strict TDD: RED → GREEN → triangulate (containment rejection, MIME/size
 * rejection, rollback of partial write).
 */

// ── Mocks ──────────────────────────────────────────────────────────────────

const { createClient, createServiceRoleClient, from, getUser, storageFrom, rpc } = vi.hoisted(
  () => ({
    createClient: vi.fn(),
    createServiceRoleClient: vi.fn(),
    from: vi.fn(),
    getUser: vi.fn(),
    storageFrom: vi.fn(),
    rpc: vi.fn(),
  }),
);

vi.mock("@/lib/supabase/server", () => ({ createClient, createServiceRoleClient }));

type ChainMock = ReturnType<typeof vi.fn>;
function mockTables(tables: Record<string, unknown>) {
  const chains = new Map<string, Record<string, ChainMock>>();
  for (const name of [...Object.keys(tables), "project_asset_operations"]) {
    const select = vi.fn();
    const maybeSingle = vi.fn();
    const order = vi.fn();
    const or = vi.fn().mockReturnValue({ order });
    const eqSelect2 = vi.fn().mockReturnValue({ maybeSingle });
    const inQuery = vi.fn().mockResolvedValue({ data: [], error: null });
    const eqSelect = vi.fn().mockReturnValue({ eq: eqSelect2, or, order, in: inQuery });
    const insertSingle = vi.fn();
    const insertSelect = vi.fn().mockReturnValue({ single: insertSingle });
    const insert = vi.fn().mockReturnValue({ select: insertSelect });
    const updateEq2 = vi.fn();
    const updateEq1 = vi.fn().mockReturnValue({ eq: updateEq2 });
    const update = vi.fn().mockReturnValue({ eq: updateEq1 });
    const deleteEq2 = vi.fn();
    const deleteEq1 = vi.fn().mockReturnValue({ eq: deleteEq2 });
    const deleteChain = vi.fn().mockReturnValue({ eq: deleteEq1 });
    chains.set(name, {
      select,
      maybeSingle,
      eqSelect,
      eqSelect2,
      or,
      order,
      insert,
      insertSelect,
      insertSingle,
      update,
      updateEq1,
      updateEq2,
      delete: deleteChain,
      deleteEq1,
      deleteEq2,
    });
    select.mockReturnValue({ eq: eqSelect });
  }
  from.mockImplementation((table: string) => chains.get(table) ?? {});
  let operation: Record<string, unknown>;
  rpc.mockImplementation(async (name, input) => {
    if (name === "reserve_project_asset_upload") {
      operation = { id: input.p_id, project_id: input.p_project_id, state: "pending", metadata: input.p_metadata };
      return { data: operation, error: null };
    }
    if (name === "finalize_project_asset_upload") return { data: "ready", error: null };
    if (name === "begin_project_asset_delete") return { data: { id: input.p_id, project_id: input.p_project_id, metadata: { storage_path: `${input.p_project_id}/assets/123.jpg`, purpose: "reference" }, state: "deleting" }, error: null };
    return { data: null, error: null };
  });
  createServiceRoleClient.mockReturnValue({ from, rpc, storage: { from: storageFrom } });
  return chains;
}

function mockAdminAuth() {
  getUser.mockResolvedValue({
    data: { user: { id: "admin-user-1", app_metadata: { role: "admin" } } },
    error: null,
  });
  createClient.mockResolvedValue({ auth: { getUser } });
}

function mockNoAuth() {
  getUser.mockResolvedValue({ data: { user: null }, error: null });
  createClient.mockResolvedValue({ auth: { getUser } });
}

afterEach(() => vi.clearAllMocks());

// ── Admin gate ─────────────────────────────────────────────────────────────

describe("project-assets admin gate", () => {
  beforeEach(() => vi.resetModules());

  it("rejects an unauthenticated user before any data access", async () => {
    mockNoAuth();
    const { listProjectAssets } = await import("./project-assets");
    const result = await listProjectAssets("11111111-1111-4111-8111-111111111111");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHORIZED");
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });
});

// ── listProjectAssets ──────────────────────────────────────────────────────

describe("listProjectAssets", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("returns an empty list for a project with no assets", async () => {
    const chains = mockTables({ project_assets: {} });
    chains.get("project_assets")!.order.mockResolvedValue({ data: [], error: null });

    const { listProjectAssets } = await import("./project-assets");
    const result = await listProjectAssets("p1");
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toEqual([]);
    expect(chains.get("project_assets")!.eqSelect).toHaveBeenCalledWith("project_id", "p1");
    expect(chains.get("project_assets")!.or).toHaveBeenCalledWith("purpose.is.null,purpose.in.(invitation,reference)");
  });

  it("returns project assets with their metadata", async () => {
    const chains = mockTables({ project_assets: {} });
    chains.get("project_assets")!.order.mockResolvedValue({
      data: [
        {
          id: "a1",
          project_id: "p1",
          storage_path: "p1/assets/123.jpg",
          filename: "123.jpg",
          mime_type: "image/jpeg",
          byte_size: 2048,
          created_at: "2026-09-01T10:00:00Z",
        },
      ],
      error: null,
    });

    const { listProjectAssets } = await import("./project-assets");
    const result = await listProjectAssets("p1");
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toHaveLength(1);
    expect(result.data[0].filename).toBe("123.jpg");
    expect(result.data[0].storage_path).toBe("p1/assets/123.jpg");
  });
});

// ── uploadProjectAsset ─────────────────────────────────────────────────────

describe("uploadProjectAsset", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

function fakeForm(size = 1024, type = "image/jpeg", name = "photo.jpg"): FormData {
  const fd = new FormData();
  fd.set("file", new File([new Uint8Array(size)], name, { type }));
  fd.set("purpose", "reference");
  fd.set("operationId", "22222222-2222-4222-8222-222222222222");
  return fd;
}

  it("requires explicit consent for an invitation asset", async () => {
    const chains = mockTables({ project_assets: {} });
    storageFrom.mockReturnValue({ upload: vi.fn() });
    const form = fakeForm();
    form.set("purpose", "invitation");
    const { uploadProjectAsset } = await import("./project-assets");
    const result = await uploadProjectAsset("11111111-1111-4111-8111-111111111111", form);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("INVALID_CLASSIFICATION");
    expect(chains.get("project_assets")!.insert).not.toHaveBeenCalled();
  });

  it("uploads an allowed image under the project prefix and records metadata", async () => {
    const chains = mockTables({ project_assets: {} });
    const upload = vi.fn().mockResolvedValue({ error: null });
    storageFrom.mockReturnValue({ upload });
    chains.get("project_assets")!.insertSingle.mockResolvedValue({
      data: { id: "a1", storage_path: "projects/p1/assets/uuid.jpg" },
      error: null,
    });

    const { uploadProjectAsset } = await import("./project-assets");
    const result = await uploadProjectAsset("11111111-1111-4111-8111-111111111111", fakeForm());
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.storage_path).toMatch(/^11111111-1111-4111-8111-111111111111\/assets\//);

    // Upload goes to the project-assets bucket only.
    expect(upload).toHaveBeenCalledTimes(1);
    const [objectPath, , opts] = upload.mock.calls[0];
    expect(objectPath).toMatch(/^11111111-1111-4111-8111-111111111111\/assets\//);
    expect(opts.contentType).toBe("image/jpeg");

    expect(rpc).toHaveBeenCalledWith("reserve_project_asset_upload", expect.objectContaining({ p_metadata: expect.objectContaining({
      project_id: "11111111-1111-4111-8111-111111111111", mime_type: "image/jpeg", byte_size: 1024,
    }) }));
  });

  it("rejects a disallowed MIME type BEFORE any storage or metadata write", async () => {
    const chains = mockTables({ project_assets: {} });
    const upload = vi.fn();
    storageFrom.mockReturnValue({ upload, download: vi.fn().mockResolvedValue({ data: null, error: { message: "missing" } }) });

    const { uploadProjectAsset } = await import("./project-assets");
    const result = await uploadProjectAsset(
      "11111111-1111-4111-8111-111111111111",
      fakeForm(1024, "text/html"),
    );
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("INVALID_MIME_TYPE");
    expect(upload).not.toHaveBeenCalled();
    expect(chains.get("project_assets")!.insert).not.toHaveBeenCalled();
  });

  it("rejects an oversized file BEFORE any storage or metadata write", async () => {
    const chains = mockTables({ project_assets: {} });
    const upload = vi.fn();
    storageFrom.mockReturnValue({ upload, download: vi.fn().mockResolvedValue({ data: null, error: { message: "missing" } }) });

    const { uploadProjectAsset } = await import("./project-assets");
    const result = await uploadProjectAsset(
      "11111111-1111-4111-8111-111111111111",
      fakeForm(11 * 1024 * 1024),
    );
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("FILE_TOO_LARGE");
    expect(upload).not.toHaveBeenCalled();
    expect(chains.get("project_assets")!.insert).not.toHaveBeenCalled();
  });

  it("rejects a missing file with INVALID_FILE", async () => {
    const chains = mockTables({ project_assets: {} });
    const upload = vi.fn();
    storageFrom.mockReturnValue({ upload, download: vi.fn().mockResolvedValue({ data: null, error: { message: "missing" } }) });

    const { uploadProjectAsset } = await import("./project-assets");
    const result = await uploadProjectAsset("11111111-1111-4111-8111-111111111111", new FormData());
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("INVALID_FILE");
    expect(upload).not.toHaveBeenCalled();
    expect(chains.get("project_assets")!.insert).not.toHaveBeenCalled();
  });

  it("rejects an over-long filename (cap) BEFORE any storage or metadata write", async () => {
    const chains = mockTables({ project_assets: {} });
    const upload = vi.fn();
    storageFrom.mockReturnValue({ upload, download: vi.fn().mockResolvedValue({ data: null, error: { message: "missing" } }) });

    const { uploadProjectAsset } = await import("./project-assets");
    const result = await uploadProjectAsset(
      "11111111-1111-4111-8111-111111111111",
      fakeForm(1024, "image/jpeg", `${"x".repeat(256)}.jpg`),
    );
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("FILE_NAME_TOO_LONG");
    expect(upload).not.toHaveBeenCalled();
    expect(chains.get("project_assets")!.insert).not.toHaveBeenCalled();
  });

  it("returns STORAGE_ERROR when the object upload fails (no metadata row)", async () => {
    const chains = mockTables({ project_assets: {} });
    const upload = vi.fn().mockResolvedValue({ error: { message: "upload failed" } });
    storageFrom.mockReturnValue({ upload, download: vi.fn().mockResolvedValue({ data: null, error: { message: "missing" } }) });

    const { uploadProjectAsset } = await import("./project-assets");
    const result = await uploadProjectAsset("11111111-1111-4111-8111-111111111111", fakeForm());
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("STORAGE_ERROR");
    expect(chains.get("project_assets")!.insert).not.toHaveBeenCalled();
  });

  it("retains its durable reference and uploaded bytes when final metadata fails", async () => {
    mockTables({ project_assets: {} });
    const upload = vi.fn().mockResolvedValue({ error: null });
    const remove = vi.fn().mockResolvedValue({ error: null });
    storageFrom.mockReturnValue({ upload, remove });
    const reserve = rpc.getMockImplementation()!;
    rpc.mockImplementation(async (name, args) => name === "finalize_project_asset_upload" ? { data: null, error: { message: "row failed" } } : reserve(name, args));

    const { uploadProjectAsset } = await import("./project-assets");
    const result = await uploadProjectAsset("11111111-1111-4111-8111-111111111111", fakeForm());
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("DB_ERROR");
    expect(remove).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith("reserve_project_asset_upload", expect.any(Object));
  });
});

// ── deleteProjectAsset ─────────────────────────────────────────────────────

describe("deleteProjectAsset", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("deletes the metadata row and the storage object", async () => {
    const chains = mockTables({ project_assets: {} });
    chains.get("project_assets")!.maybeSingle.mockResolvedValue({
      data: { id: "a1", project_id: "p1", purpose: "reference", storage_path: "p1/assets/123.jpg" },
      error: null,
    });
    chains.get("project_assets")!.deleteEq2.mockResolvedValue({ error: null });
    const remove = vi.fn().mockResolvedValue({ error: null });
    storageFrom.mockReturnValue({ remove });

    const { deleteProjectAsset } = await import("./project-assets");
    const result = await deleteProjectAsset("p1", "a1");
    expect(result.success).toBe(true);
    expect(rpc).toHaveBeenCalledWith("finish_project_asset_delete", { p_id: "a1", p_project_id: "p1" });
    expect(remove).toHaveBeenCalledWith(["p1/assets/123.jpg"]);
  });
});

describe("updateProjectAssetIntent", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  function intentForm() {
    const form = new FormData();
    form.set("assetIntent", "hero");
    form.set("approvedAlt", "Retrato de Ana");
    form.set("focalPoint", "center");
    form.set("cropMode", "cover");
    return form;
  }

  it("updates only an asset proved to belong to the requested project", async () => {
    const chains = mockTables({ project_assets: {} });
    chains.get("project_assets")!.maybeSingle.mockResolvedValue({
      data: { id: "a1", purpose: "invitation", usage_consent_at: "2026-09-24T12:00:00.000Z", mime_type: "image/jpeg" },
      error: null,
    });
    chains.get("project_assets")!.updateEq2.mockResolvedValue({ error: null });

    const { updateProjectAssetIntent } = await import("./project-assets");
    const result = await updateProjectAssetIntent("p1", "a1", intentForm());

    expect(result).toEqual({ success: true, data: { asset_id: "a1" } });
    expect(chains.get("project_assets")!.eqSelect).toHaveBeenCalledWith("id", "a1");
    expect(chains.get("project_assets")!.eqSelect2).toHaveBeenCalledWith("project_id", "p1");
    expect(chains.get("project_assets")!.update).toHaveBeenCalledWith(expect.objectContaining({
      asset_intent: "hero", approved_alt: "Retrato de Ana", focal_point: "center", crop_mode: "cover",
    }));
    expect(chains.get("project_assets")!.updateEq1).toHaveBeenCalledWith("id", "a1");
    expect(chains.get("project_assets")!.updateEq2).toHaveBeenCalledWith("project_id", "p1");
  });

  async function saveOver(stored: Record<string, unknown>, fields: Record<string, string>) {
    const chains = mockTables({ project_assets: {} });
    chains.get("project_assets")!.maybeSingle.mockResolvedValue({
      data: { id: "a1", purpose: "invitation", usage_consent_at: "2026-09-24T12:00:00.000Z", mime_type: "image/jpeg", approved_caption: null, focal_point: null, crop_mode: null, audio_title: null, audio_artist: null, ...stored },
      error: null,
    });
    chains.get("project_assets")!.updateEq2.mockResolvedValue({ error: null });
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    const { updateProjectAssetIntent } = await import("./project-assets");
    return { result: await updateProjectAssetIntent("p1", "a1", form), update: chains.get("project_assets")!.update };
  }

  it("keeps the stored caption, focus and crop that the short form does not send", async () => {
    const { result, update } = await saveOver(
      { approved_caption: "Ana", focal_point: "top", crop_mode: "cover" },
      { assetIntent: "gallery", displayOrder: "2", approvedAlt: "Ana junto a las flores" },
    );
    expect(result.success).toBe(true);
    expect(update).toHaveBeenCalledWith({
      asset_intent: "gallery", display_order: 2, approved_alt: "Ana junto a las flores",
      approved_caption: "Ana", focal_point: "top", crop_mode: "cover", audio_title: null, audio_artist: null,
    });
  });

  it("drops a stored cover crop when the photo becomes the logo, which never allows it", async () => {
    const { result, update } = await saveOver({ crop_mode: "cover", focal_point: "top" }, { assetIntent: "logo", approvedAlt: "Monograma" });
    expect(result.success).toBe(true);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ asset_intent: "logo", crop_mode: null, focal_point: "top" }));
  });

  it("keeps the stored audio title, which audio requires", async () => {
    const { result, update } = await saveOver({ mime_type: "audio/mpeg", audio_title: "Vals" }, { assetIntent: "audio" });
    expect(result.success).toBe(true);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ asset_intent: "audio", audio_title: "Vals" }));
  });

  it("rejects a project mismatch before attempting an update", async () => {
    const chains = mockTables({ project_assets: {} });
    chains.get("project_assets")!.maybeSingle.mockResolvedValue({ data: null, error: null });

    const { updateProjectAssetIntent } = await import("./project-assets");
    const result = await updateProjectAssetIntent("other-project", "a1", intentForm());

    expect(result).toMatchObject({ success: false, code: "NOT_FOUND" });
    expect(chains.get("project_assets")!.update).not.toHaveBeenCalled();
  });
});
