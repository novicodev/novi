import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const rendererPath = fileURLToPath(new URL("../implementations/shared-runtime/v1/Invitation.tsx", import.meta.url));

describe("Shared Runtime renderer boundaries", () => {
  it("does not branch on project identity, world, slug, or fixture names", () => {
    const source = readFileSync(rendererPath, "utf8");
    expect(source).not.toMatch(/\b(?:slug|projectId|fixture|visualWorld)\b/i);
    expect(source).not.toMatch(/\.world\b/);
  });
});
