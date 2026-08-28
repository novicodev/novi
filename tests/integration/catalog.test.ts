import { describe, it, expect, beforeAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { anonClient, serviceClient } from "./helpers";
import { loadTestEnv, assertLocalNoviStack, GuardError } from "../helpers/test-env";

/**
 * WU-1 catalog RLS (sprint1-sales-machine): catalog tables (`packages`,
 * `templates`, `package_templates`) are world-readable (selection UI) but
 * anonymous writes are denied (42501). Runs ONLY against the real local Supabase
 * stack on 553xx; if it is not reachable the suite skips with a clear note and
 * relies on SQL review instead. Never hangs waiting for the stack.
 */
const CATALOG_TABLES = ["packages", "templates", "package_templates"] as const;

let reachable = false;
let skipReason = "";
try {
  const env = loadTestEnv();
  await assertLocalNoviStack(env);
  reachable = true;
} catch (err) {
  if (err instanceof GuardError) {
    skipReason = `local novi stack not reachable (${err.check}): ${err.message}`;
  } else {
    skipReason = `env/guard error: ${(err as Error).message}`;
  }
}

const maybe = reachable ? describe : describe.skip;

maybe("Catalog RLS: anonymous read allowed, write blocked", () => {
  let anon: SupabaseClient;
  let service: SupabaseClient;

  beforeAll(() => {
    anon = anonClient();
    service = serviceClient();
  });

  it("anonymous can SELECT every catalog table", async () => {
    for (const table of CATALOG_TABLES) {
      // package_templates uses a composite PK (no single `id` column), so select
      // all columns — the assertion is purely that anon read is permitted.
      const { data, error } = await anon.from(table).select("*").limit(1);
      expect(error, `anon select ${table} should be allowed`).toBeNull();
      expect(Array.isArray(data)).toBe(true);
    }
  });

  it("anonymous write to catalog is denied (no insert privilege/policy)", async () => {
    const slug = `anon-injected-${Date.now().toString(36)}`;
    const { error } = await anon.from("packages").insert({
      name: "anon-injected",
      slug,
      features: [],
    });
    // Either a hard permission-denied (42501) or a silently-dropped insert — the
    // security invariant is that nothing lands.
    expect(error).not.toBeNull();
    const { count } = await service
      .from("packages")
      .select("id", { count: "exact", head: true })
      .eq("name", "anon-injected");
    expect(count ?? 0).toBe(0);
  });

  it("catalog is seeded (>=2 packages, >=2 templates, >=3 mappings)", async () => {
    const { count: pkgCount, error: pkgErr } = await anon
      .from("packages")
      .select("id", { count: "exact", head: true });
    expect(pkgErr).toBeNull();
    expect(pkgCount ?? 0).toBeGreaterThanOrEqual(2);

    const { count: tplCount, error: tplErr } = await anon
      .from("templates")
      .select("id", { count: "exact", head: true });
    expect(tplErr).toBeNull();
    expect(tplCount ?? 0).toBeGreaterThanOrEqual(2);

    const { count: mapCount, error: mapErr } = await anon
      .from("package_templates")
      .select("package_id", { count: "exact", head: true });
    expect(mapErr).toBeNull();
    expect(mapCount ?? 0).toBeGreaterThanOrEqual(3);
  });
});

if (!reachable) {
  describe("Catalog RLS (skipped — stack not reachable)", () => {
    it.skip(skipReason || "local novi stack not reachable", () => {});
  });
}
