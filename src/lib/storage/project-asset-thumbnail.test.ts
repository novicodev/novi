import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ gate: vi.fn(), service: vi.fn(), download: vi.fn() }));
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate: mocks.gate }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: mocks.service }));
import { getProjectAssetThumbnail } from "./project-asset-thumbnail";

describe("project asset thumbnail", () => {
  let asset: Record<string, unknown>;
  beforeEach(() => {
    vi.clearAllMocks();
    asset = { storage_path: "projects/p1/assets/a.jpg", purpose: "invitation", filename: "a.jpg" };
    mocks.gate.mockResolvedValue({ authorized: true });
    mocks.service.mockReturnValue({
      from: (table: string) => {
        const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: table === "project_assets" ? asset : null, error: null }) };
        return chain;
      },
      storage: { from: () => ({ download: mocks.download }) },
    });
  });

  it("returns a small WebP with the phone's orientation applied", async () => {
    const photo = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: "#a55" } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    mocks.download.mockResolvedValue({ data: new Blob([new Uint8Array(photo)]), error: null });
    const result = await getProjectAssetThumbnail("p1", "a1");
    if (!result.success) throw new Error(result.error);
    expect(await sharp(result.data).metadata()).toMatchObject({ format: "webp", width: 640, height: 1280 });
  });

  it("reads nothing without an admin, and never a payment receipt", async () => {
    mocks.gate.mockResolvedValue({ authorized: false, code: "UNAUTHORIZED", error: "Denied" });
    expect(await getProjectAssetThumbnail("p1", "a1")).toMatchObject({ code: "UNAUTHORIZED" });
    expect(mocks.service).not.toHaveBeenCalled();
    mocks.gate.mockResolvedValue({ authorized: true });
    asset.purpose = "payment_receipt";
    expect(await getProjectAssetThumbnail("p1", "a1")).toMatchObject({ code: "NOT_FOUND" });
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it("reports a damaged image instead of throwing", async () => {
    mocks.download.mockResolvedValue({ data: new Blob(["no es una foto"]), error: null });
    expect(await getProjectAssetThumbnail("p1", "a1")).toMatchObject({ success: false, code: "READ_ERROR" });
  });
});
