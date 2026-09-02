import { describe, expect, it } from "vitest";
import {
  ALLOWED_PROJECT_ASSET_MIME,
  MAX_PROJECT_ASSET_BYTES,
  PROJECT_ASSETS_BUCKET,
  projectAssetPath,
  validateProjectAssetUpload,
} from "./project-assets";

/**
 * Slice 3 (task 3.3) — project asset path building + upload validation.
 *
 * Spec: project-collaboration — "Project Asset Metadata".
 * - Paths MUST be contained within a project-owned prefix
 *   (projects/{projectId}/... — the action layer enforces containment via
 *   validateAssetPath; here we build the canonical path).
 * - MIME and size limits MUST be enforced server-side.
 * - Invitation asset paths under events/{eventId}/... MUST remain unchanged
 *   (this module only builds project-assets bucket paths).
 *
 * Strict TDD: RED (tests reference not-yet-existing module) → GREEN →
 * triangulate (allowed/disallowed MIME, size boundary, traversal-safe ext).
 */

describe("projectAssetPath", () => {
  it("builds a path under the project-owned prefix projects/{projectId}/assets/", () => {
    const path = projectAssetPath(
      "11111111-1111-4111-8111-111111111111",
      "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      "jpg",
    );
    expect(path).toBe(
      "11111111-1111-4111-8111-111111111111/assets/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.jpg",
    );
    // The path starts with the project prefix (contained).
    expect(path.startsWith("11111111-1111-4111-8111-111111111111/")).toBe(true);
  });

  it("sanitizes the extension (lowercase, strips leading dot, non-alphanumeric)", () => {
    expect(projectAssetPath("p1", "u1", ".PNG")).toBe("p1/assets/u1.png");
    expect(projectAssetPath("p1", "u1", "we;ird")).toBe("p1/assets/u1.weird");
  });

  it("falls back to a safe extension when none is derivable", () => {
    expect(projectAssetPath("p1", "u1", "")).toBe("p1/assets/u1.bin");
  });
});

describe("validateProjectAssetUpload", () => {
  function fakeFile(size: number, mime: string): File {
    return { size, type: mime, name: "asset.jpg" } as File;
  }

  it("accepts an allowed image MIME under the size limit", () => {
    expect(validateProjectAssetUpload(fakeFile(1024, "image/jpeg"))).toEqual({
      valid: true,
    });
  });

  it("rejects a disallowed MIME type", () => {
    const result = validateProjectAssetUpload(fakeFile(1024, "text/html"));
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toBe("INVALID_MIME_TYPE");
  });

  it("rejects an oversized file at the size boundary + 1", () => {
    const result = validateProjectAssetUpload(
      fakeFile(MAX_PROJECT_ASSET_BYTES + 1, "image/png"),
    );
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toBe("FILE_TOO_LARGE");
  });

  it("accepts a file exactly at the size limit", () => {
    expect(validateProjectAssetUpload(fakeFile(MAX_PROJECT_ASSET_BYTES, "image/webp"))).toEqual({
      valid: true,
    });
  });

  it("rejects an empty file", () => {
    const result = validateProjectAssetUpload(fakeFile(0, "image/png"));
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toBe("INVALID_FILE");
  });

  it("exposes only the project-assets bucket (invitation bucket untouched)", () => {
    expect(PROJECT_ASSETS_BUCKET).toBe("project-assets");
    expect(ALLOWED_PROJECT_ASSET_MIME).toContain("image/jpeg");
  });
});

describe("client asset containment", () => {
  it("accepts a contained projects/{projectId}/assets/ path", async () => {
    const { isClientAssetPathContained, clientProjectAssetPath } = await import("./project-assets");
    const path = clientProjectAssetPath("proj-123", "uuid-1", "jpg");
    expect(isClientAssetPathContained("proj-123", path)).toBe(true);
  });
  it("rejects traversal and foreign prefix", async () => {
    const { isClientAssetPathContained } = await import("./project-assets");
    expect(isClientAssetPathContained("proj-123", "projects/other/assets/x.jpg")).toBe(false);
    expect(isClientAssetPathContained("proj-123", "projects/proj-123/../other/x.jpg")).toBe(false);
  });
});