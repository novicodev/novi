import { describe, it, expect } from "vitest";
import { planAdminUpsert } from "../../scripts/seed-admin";

const CREDS = { email: "admin@novi.test", password: "novi-test-admin-password" };

describe("planAdminUpsert", () => {
  it("creates the admin when no user exists, then always promotes", () => {
    const plan = planAdminUpsert(null, CREDS);

    expect(plan).toHaveLength(2);
    expect(plan[0]).toEqual({
      kind: "create",
      email: CREDS.email,
      password: CREDS.password,
      emailConfirm: true,
    });
    // Promotion happens regardless of creation — role is never left unset.
    expect(plan[1]).toMatchObject({
      kind: "update",
      appMetadata: { role: "admin" },
      password: CREDS.password,
    });
  });

  it("re-runs without duplicating: existing user only gets promoted", () => {
    const plan = planAdminUpsert({ id: "user-uuid-1" }, CREDS);

    expect(plan).toHaveLength(1);
    expect(plan[0]).toEqual({
      kind: "update",
      userId: "user-uuid-1",
      appMetadata: { role: "admin" },
      password: CREDS.password,
    });
  });
});
