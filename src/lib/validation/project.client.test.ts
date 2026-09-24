import { describe, expect, it } from "vitest";
import { CreateClientProjectSchema, validateGeneratedAssetPaths } from "./project";

/**
 * Task 3.1 RED: validation/project.ts extensions for client onboarding.
 * - CreateClientProjectSchema strict, brief V2 fail-closed, honeypot/idempotency
 * - generated-prefix containment helper
 */

describe("CreateClientProjectSchema", () => {
  const base = {
    customer: { name: "Ana" },
    packageId: "11111111-1111-4111-8111-111111111111",
    answers: { type: "boda" },
    brief: {
      definitionId: "brief-v2" as const,
      definitionVersion: 2 as const,
      content: { title: "T", summary: "S" },
    },
    idempotencyKey: "abcdefghijklmnop",
  };
  it("accepts valid payload", () => {
    expect(CreateClientProjectSchema.safeParse(base).success).toBe(true);
  });
  it("rejects a legacy template in the Shared Runtime creation path", () => {
    expect(CreateClientProjectSchema.safeParse({ ...base, templateId: "22222222-2222-4222-8222-222222222222" }).success).toBe(false);
  });
  it("rejects stale definition version", () => {
    const r = CreateClientProjectSchema.safeParse({
      ...base,
      brief: { definitionId: "brief-v2", definitionVersion: 99, content: { title: "T", summary: "S" } },
    });
    expect(r.success).toBe(false);
  });
  it("rejects unknown field", () => {
    const r = CreateClientProjectSchema.safeParse({ ...base, injected: "x" } as unknown as typeof base);
    expect(r.success).toBe(false);
  });
  it("rejects short idempotencyKey", () => {
    const r = CreateClientProjectSchema.safeParse({ ...base, idempotencyKey: "short" });
    expect(r.success).toBe(false);
  });
});

describe("validateGeneratedAssetPaths", () => {
  it("accepts contained paths", () => {
    const r = validateGeneratedAssetPaths("proj1", ["projects/proj1/assets/a.jpg", "projects/proj1/assets/b.png"]);
    expect(r.valid).toBe(true);
  });
  it("rejects traversal path", () => {
    const r = validateGeneratedAssetPaths("proj1", ["projects/proj1/assets/../evil.jpg"]);
    expect(r.valid).toBe(false);
  });
  it("rejects foreign project prefix", () => {
    const r = validateGeneratedAssetPaths("proj1", ["projects/proj2/assets/x.jpg"]);
    expect(r.valid).toBe(false);
  });
});
