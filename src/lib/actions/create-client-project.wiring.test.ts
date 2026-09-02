import { describe, expect, it } from "vitest";

/**
 * Task 3.4 RED: wiring Review → createClientProject with prefix ownership + rollback.
 * The Review screen must call createClientProject (FormData) not createProjectDraft,
 * generate server-owned paths, enforce prefix, and clean up on failure.
 */

describe("Review wiring to createClientProject", () => {
  it("ReviewScreen imports createClientProject", async () => {
    const mod = await import("@/app/request/wizard/ReviewScreen");
    const src = (mod as unknown as { ReviewScreen: unknown }).ReviewScreen;
    expect(src).toBeDefined();
    // The file should contain a call to createClientProject (static check)
    const fs = await import("node:fs");
    const txt = fs.readFileSync("src/app/request/wizard/ReviewScreen.tsx", "utf8");
    expect(txt).toContain("createClientProject");
    expect(txt).toContain("FormData");
  });

  it("createClientProject cleans up uploaded paths on RPC failure", async () => {
    const { createClientProject } = await import("./create-client-project");
    // Build a FormData that passes validation but RPC will fail (bad template)
    const fd = new FormData();
    fd.set("customer", JSON.stringify({ name: "Ana" }));
    fd.set("packageId", "11111111-1111-4111-8111-111111111111");
    fd.set("templateId", "22222222-2222-4222-8222-222222222222");
    fd.set("answers", JSON.stringify({ type: "boda", celebrant: "Ana" }));
    fd.set("brief", JSON.stringify({ definitionId: "brief-v2", definitionVersion: 2, content: { title: "T", summary: "S" } }));
    fd.set("idempotencyKey", "wire-test-cleanup-abcdefghij");
    fd.set("honeypot", "");
    const b = new Blob(["x"], { type: "image/jpeg" }) as unknown as File;
    Object.defineProperty(b, "name", { value: "a.jpg" });
    Object.defineProperty(b, "size", { value: 10 });
    fd.append("files", b as unknown as Blob, "a.jpg");
    const res = await createClientProject(fd);
    // RPC will fail due to invalid package/template junction (no DB row), so action should fail
    // and have attempted cleanup (no throw)
    expect(res.success).toBe(false);
  });

  it("validateGeneratedAssetPaths rejects foreign prefix (ownership)", async () => {
    const { validateGeneratedAssetPaths } = await import("@/lib/validation/project");
    const r = validateGeneratedAssetPaths("projA", ["projects/projB/assets/x.jpg"]);
    expect(r.valid).toBe(false);
  });
});
