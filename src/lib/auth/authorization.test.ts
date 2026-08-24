import { describe, expect, it } from "vitest";
import { hasAdminAccess } from "./authorization";

describe("hasAdminAccess", () => {
  it("allows an authenticated user with the admin app role", () => {
    expect(hasAdminAccess({ id: "user-1", app_metadata: { role: "admin" } })).toBe(true);
  });

  it("rejects anonymous users and authenticated users without the admin role", () => {
    expect(hasAdminAccess(null)).toBe(false);
    expect(hasAdminAccess({ id: "user-2", app_metadata: {} })).toBe(false);
  });
});
