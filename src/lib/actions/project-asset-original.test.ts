import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ gate: vi.fn(), service: vi.fn(), sign: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate: mocks.gate }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: mocks.service }));
import { getProjectAssetOriginal } from "./project-assets";

describe("private creative originals", () => {
  let asset: Record<string, unknown> | null;
  let operation: { state: string } | null;
  let readError: { message: string } | null;
  let filters: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    vi.clearAllMocks();
    asset = { storage_path: "projects/p1/assets/a.jpg", purpose: "reference", filename: "a.jpg" };
    operation = null;
    readError = null;
    mocks.gate.mockResolvedValue({ authorized: true });
    mocks.sign.mockResolvedValue({ data: { signedUrl: "https://local/original?token=temporary" }, error: null });
    filters = vi.fn();
    mocks.from.mockImplementation((table) => {
      const chain = { select: vi.fn().mockReturnThis(), eq: filters, maybeSingle: vi.fn(async () => ({ data: table === "project_assets" ? asset : operation, error: readError })) };
      filters.mockReturnValue(chain);
      return chain;
    });
    mocks.service.mockReturnValue({ from: mocks.from, storage: { from: () => ({ createSignedUrl: mocks.sign }) } });
  });
  it.each(["anonymous", "non-admin"])("denies %s before privileged access", async () => {
    mocks.gate.mockResolvedValue({ authorized: false, code: "UNAUTHORIZED", error: "Denied" });
    expect(await getProjectAssetOriginal("p1", "a1")).toMatchObject({ success: false, code: "UNAUTHORIZED" });
    expect(mocks.service).not.toHaveBeenCalled();
  });
  it("scopes both records and signs a temporary download", async () => {
    expect(await getProjectAssetOriginal("p1", "a1", true)).toMatchObject({ success: true });
    expect(filters).toHaveBeenCalledWith("project_id", "p1");
    expect(filters).toHaveBeenCalledWith("id", "a1");
    expect(mocks.sign).toHaveBeenCalledWith(asset!.storage_path, 60, { download: "a.jpg" });
  });
  it.each(["payment_receipt", "unknown"])("rejects purpose %s", async (purpose) => {
    asset!.purpose = purpose;
    expect(await getProjectAssetOriginal("p1", "a1")).toMatchObject({ success: false, code: "NOT_FOUND" });
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it("rejects cross-project paths", async () => {
    asset!.storage_path = "projects/p2/assets/a.jpg";
    expect(await getProjectAssetOriginal("p1", "a1")).toMatchObject({ success: false });
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it.each(["pending", "deleting", "deleted"])("rejects operation %s", async (state) => {
    operation = { state };
    expect(await getProjectAssetOriginal("p1", "a1")).toMatchObject({ success: false, code: "OPERATION_PENDING" });
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it("distinguishes read failures from absence", async () => {
    readError = { message: "offline" };
    expect(await getProjectAssetOriginal("p1", "a1")).toMatchObject({ success: false, code: "DB_ERROR" });
    readError = null;
    asset = null;
    expect(await getProjectAssetOriginal("p1", "a1")).toMatchObject({ success: false, code: "NOT_FOUND" });
  });
});
