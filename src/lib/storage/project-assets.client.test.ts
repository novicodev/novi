import { describe, expect, it } from "vitest";
import {
  clientProjectAssetPath,
  isClientAssetPathContained,
  MAX_CLIENT_PROJECT_ASSETS,
  validateClientAssetBatch,
} from "./project-assets";

/**
 * Task 3.1 RED: client-side project-assets extensions for 072 slice 3.
 * Spec: project-collaboration "Project Asset Metadata" + client-project-onboarding "Bounded Client Asset Submission"
 * - count max 5 per submission
 * - generated prefix projects/{projectId}/assets/{uuid}.{ext}
 * - containment (no traversal, no foreign prefix)
 * - MIME/name and size boundaries already covered but batch must enforce
 */

describe("clientProjectAssetPath", () => {
  it("builds path under projects/{projectId}/assets/", () => {
    const p = clientProjectAssetPath("proj-123", "uuid-abc", "jpg");
    expect(p).toBe("projects/proj-123/assets/uuid-abc.jpg");
  });
  it("sanitizes extension and is contained", () => {
    const p = clientProjectAssetPath("p1", "u1", ".PNG");
    expect(p).toBe("projects/p1/assets/u1.png");
    expect(isClientAssetPathContained("p1", p)).toBe(true);
  });
});

describe("isClientAssetPathContained", () => {
  it("rejects traversal", () => {
    expect(isClientAssetPathContained("p1", "projects/p1/assets/../evil.jpg")).toBe(false);
    expect(isClientAssetPathContained("p1", "projects/p1/../p1/assets/x.jpg")).toBe(false);
  });
  it("rejects foreign prefix", () => {
    expect(isClientAssetPathContained("p1", "projects/p2/assets/x.jpg")).toBe(false);
    expect(isClientAssetPathContained("p1", "p1/assets/x.jpg")).toBe(false);
  });
  it("accepts exact prefix", () => {
    expect(isClientAssetPathContained("abc", "projects/abc/assets/uuid.png")).toBe(true);
  });
});

describe("validateClientAssetBatch", () => {
  function fake(size: number, type: string, name = "a.jpg") {
    return { size, type, name } as File;
  }
  it("rejects more than 5 files", () => {
    const files = Array.from({ length: 6 }, () => fake(1024, "image/jpeg"));
    const r = validateClientAssetBatch(files);
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.reason).toBe("TOO_MANY_FILES");
  });
  it("exposes count limit", () => {
    expect(MAX_CLIENT_PROJECT_ASSETS).toBe(5);
  });
  it("rejects disallowed mime via batch", () => {
    const r = validateClientAssetBatch([fake(1024, "text/html", "evil.html")]);
    expect(r.valid).toBe(false);
  });
  it("rejects traversal-style filename", () => {
    const r = validateClientAssetBatch([fake(1024, "image/jpeg", "../evil.jpg")]);
    expect(r.valid).toBe(false);
  });
  it("accepts zero files", () => {
    expect(validateClientAssetBatch([])).toEqual({ valid: true });
  });
});
