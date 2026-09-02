import { describe, expect, it } from "vitest";
import { isClientAssetPathContained } from "@/lib/storage/project-assets";

describe("project onboarding containment", () => {
  it("containment check handles client prefix", () => {
    expect(isClientAssetPathContained("proj-1", "projects/proj-1/assets/x.jpg")).toBe(true);
    expect(isClientAssetPathContained("proj-1", "projects/other/assets/x.jpg")).toBe(false);
  });
  it("rejects traversal", () => {
    expect(isClientAssetPathContained("proj-1", "projects/proj-1/../other/x.jpg")).toBe(false);
  });
});

describe("project onboarding rate limit observable", () => {
  it("exports expected constants via storage helpers", async () => {
    const m = await import("@/lib/storage/project-assets");
    expect(m.MAX_CLIENT_PROJECT_ASSETS).toBe(5);
  });
});
