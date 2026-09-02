import { describe, expect, it, vi, beforeEach } from "vitest";

/**
 * Task 3.2 RED: create-client-project FormData guards, re-resolution, V2 fail-closed.
 * Strict TDD — tests reference not-yet-existing module.
 */

vi.mock("@/lib/supabase/server", () => ({
  createServiceRoleClient: vi.fn(() => ({
    from: vi.fn(),
    rpc: vi.fn(),
    storage: { from: vi.fn() },
  })),
}));

describe("createClientProject — validation-before-effects", () => {
  it("exports createClientProject function", async () => {
    const mod = await import("./create-client-project");
    expect(typeof mod.createClientProject).toBe("function");
  });

  it("rejects honeypot before side effects", async () => {
    const { createClientProject } = await import("./create-client-project");
    const fd = new FormData();
    fd.set("customer", JSON.stringify({ name: "Ana" }));
    fd.set("packageId", "11111111-1111-4111-8111-111111111111");
    fd.set("templateId", "22222222-2222-4222-8222-222222222222");
    fd.set("answers", JSON.stringify({ type: "boda" }));
    fd.set("brief", JSON.stringify({ definitionId: "brief-v2", definitionVersion: 2, content: { title: "T", summary: "S" } }));
    fd.set("idempotencyKey", "abcdefghijklmnop");
    fd.set("honeypot", "bot");
    const res = await createClientProject(fd);
    expect(res.success).toBe(false);
    if (!res.success) expect(res.code).toBe("ABUSE_REJECTED");
  });

  it("rejects stale brief definition fail-closed", async () => {
    const { createClientProject } = await import("./create-client-project");
    const fd = new FormData();
    fd.set("customer", JSON.stringify({ name: "Ana" }));
    fd.set("packageId", "11111111-1111-4111-8111-111111111111");
    fd.set("templateId", "22222222-2222-4222-8222-222222222222");
    fd.set("answers", JSON.stringify({ type: "boda" }));
    fd.set("brief", JSON.stringify({ definitionId: "brief-v2", definitionVersion: 99, content: { title: "T", summary: "S" } }));
    fd.set("idempotencyKey", "abcdefghijklmnop");
    fd.set("honeypot", "");
    const res = await createClientProject(fd);
    expect(res.success).toBe(false);
  });

  it("parses customer json safely", async () => {
    const mod = await import("@/lib/validation/client-project-parse");
    expect(typeof mod.parseCreateClientProjectFormData).toBe("function");
    const fd = new FormData();
    fd.set("customer", "NOT_JSON");
    fd.set("packageId", "11111111-1111-4111-8111-111111111111");
    fd.set("templateId", "22222222-2222-4222-8222-222222222222");
    fd.set("answers", JSON.stringify({}));
    fd.set("brief", JSON.stringify({ definitionId: "brief-v2", definitionVersion: 2, content: { title: "T", summary: "S" } }));
    fd.set("idempotencyKey", "abcdefghijklmnop");
    const parsed = mod.parseCreateClientProjectFormData(fd);
    expect(parsed.error).toBeDefined();
  });
});

describe("parseCreateClientProjectFormData helpers", () => {
  it("extracts files 0..5", async () => {
    const { parseCreateClientProjectFormData } = await import("@/lib/validation/client-project-parse");
    const fd = new FormData();
    fd.set("customer", JSON.stringify({ name: "Ana" }));
    fd.set("packageId", "11111111-1111-4111-8111-111111111111");
    fd.set("templateId", "22222222-2222-4222-8222-222222222222");
    fd.set("answers", JSON.stringify({ type: "boda", celebrant: "Ana" }));
    fd.set("brief", JSON.stringify({ definitionId: "brief-v2", definitionVersion: 2, content: { title: "T", summary: "S" } }));
    fd.set("idempotencyKey", "abcdefghijklmnop");
    // add 2 files via polyfill Blob
    const b1 = new Blob(["a"], { type: "image/jpeg" }) as unknown as File;
    Object.defineProperty(b1, "name", { value: "a.jpg" });
    Object.defineProperty(b1, "size", { value: 100 });
    fd.append("files", b1 as unknown as Blob, "a.jpg");
    const r = parseCreateClientProjectFormData(fd);
    expect(r.files?.length).toBe(1);
  });
});
