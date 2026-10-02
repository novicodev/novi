import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { loadTestEnv } from "../helpers/test-env";
import { anonClient, plainUserClient } from "./helpers";

describe("legacy project creation is retired", () => {
  it("revokes every overload from all application roles", () => {
    const status = JSON.parse(execFileSync("supabase", ["status", "--output", "json", ...(process.env.NOVI_TEST_SUPABASE_WORKDIR ? ["--workdir", process.env.NOVI_TEST_SUPABASE_WORKDIR] : [])], { encoding: "utf8", stdio: "pipe" }));
    expect(status.API_URL).toBe(loadTestEnv().SUPABASE_URL);
    expect(new URL(status.DB_URL).hostname).toBe("127.0.0.1");
    const result = execFileSync("psql", [status.DB_URL, "-At", "-v", "ON_ERROR_STOP=1", "-c", `select proname || ':' || role || ':' || has_function_privilege(role,oid,'EXECUTE') from pg_proc cross join (values ('anon'),('authenticated'),('service_role')) r(role) where pronamespace='public'::regnamespace and proname in ('create_client_project','create_direct_project','create_project_with_brief','create_project_draft') order by proname,role`], { encoding: "utf8" }).trim().split("\n");
    expect(result).toHaveLength(12);
    expect(result.every((row) => row.endsWith(":false"))).toBe(true);
  });
  it("preserves private historical submissions", async () => {
    for (const client of [anonClient(), await plainUserClient()]) {
      const rows = await client.from("client_onboarding_submissions").select("id");
      expect(rows.data?.length ?? 0).toBe(0);
    }
  });
});
