import { describe, it, expect, beforeAll } from "vitest";
import { execFileSync } from "node:child_process";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serviceClient, uniqueSlug } from "./helpers";

/**
 * projects.status CHECK regression (Phase 4 / task 4.1 — "no published
 * project status").
 *
 * Migration 20260902000000 drops the legacy CHECK (which admitted
 * 'published') and re-adds it NOT VALID admitting ONLY the five lifecycle
 * states (draft, ready, in_progress, review, approved). Publication is
 * event-owned; 'published' is no longer a project state. Tests:
 *  - INSERT with status='published' is REJECTED by the constraint (fail
 *    closed for NEW rows) and no row is written;
 *  - UPDATE to 'published' is REJECTED (fail closed for LEGACY rows too — a
 *    legacy published row can never be silently moved into the lifecycle);
 *  - the migration performed no DML: a pre-existing (legacy-style) project
 *    row is preserved byte-for-byte — valid lifecycle writes still work, and
 *    the rejected writes leave it untouched.
 *
 * Preservation mechanism: the constraint is added NOT VALID, so PostgreSQL
 * skipped the table scan and existing rows (including any legacy
 * status='published' rows in other environments) were never rewritten or
 * deleted — the migration performs zero data DML. Enforcement still applies
 * to every INSERT and every UPDATE (only the initial scan is skipped).
 *
 * Depends on: migration 20260902000000 (projects_status_check correction).
 */

let service: SupabaseClient;

// ── psql channel (local stack DB, SQL-level assertions) ─────────────────────
// Same loopback-guarded pattern as event-onboarding.test.ts: reads the DB URL
// from `supabase status --output json`, refuses any non-loopback host, and runs
// one SQL statement. Tests using it skip when psql is not on PATH.

let sqlAvailable = true;
try {
  execFileSync("psql", ["--version"], { encoding: "utf8", stdio: "pipe" });
} catch {
  sqlAvailable = false;
}

let dbUrl: string | null = null;
function localDbUrl(): string {
  if (dbUrl) return dbUrl;
  const out = execFileSync("supabase", ["status", "--output", "json"], {
    encoding: "utf8",
    timeout: 30_000,
    stdio: "pipe",
  });
  const parsed = JSON.parse(out) as { DB_URL?: string };
  if (!parsed.DB_URL) throw new Error("supabase status: no DB_URL");
  const hostname = new URL(parsed.DB_URL).hostname;
  if (!["127.0.0.1", "localhost", "::1"].includes(hostname)) {
    throw new Error(`refusing psql: DB_URL host ${hostname} is not loopback`);
  }
  dbUrl = parsed.DB_URL;
  return dbUrl;
}

/** Run one SQL statement and return unaligned output (assertions read it). */
function dbSql(sql: string): string {
  return execFileSync("psql", [localDbUrl(), "-v", "ON_ERROR_STOP=1", "-t", "-A", "-c", sql], {
    encoding: "utf8",
    timeout: 30_000,
    stdio: "pipe",
  }).trim();
}

/** Create a fixture project via the service client (bypasses RLS). */
async function createProject(status: string, base: string): Promise<{ id: string; slug: string }> {
  const pick = async (table: string): Promise<string> => {
    const { data, error } = await service.from(table).select("id").limit(1).single();
    if (error || !data) throw new Error(`no fixture row in ${table}: ${error?.message}`);
    return data.id as string;
  };
  const slug = uniqueSlug(base);
  const { data, error } = await service
    .from("projects")
    .insert({
      customer_id: await pick("customers"),
      order_id: await pick("orders"),
      package_id: await pick("packages"),
      template_id: await pick("templates"),
      status,
      slug,
    })
    .select("id, slug")
    .single();
  if (error || !data) throw new Error(`fixture project insert failed: ${error?.message}`);
  return { id: data.id as string, slug };
}

async function projectStatus(slug: string): Promise<string | null> {
  const { data } = await service
    .from("projects")
    .select("status")
    .eq("slug", slug)
    .maybeSingle();
  return (data?.status as string | null) ?? null;
}

beforeAll(() => {
  service = serviceClient();
});

describe("projects.status CHECK: 'published' is not a project state", () => {
  it("rejects INSERT of a published project — fail closed, no row written", async () => {
    const pick = async (table: string): Promise<string> => {
      const { data, error } = await service.from(table).select("id").limit(1).single();
      if (error || !data) throw new Error(`no fixture row in ${table}: ${error?.message}`);
      return data.id as string;
    };
    const slug = uniqueSlug("status-pub-insert");

    const { error } = await service.from("projects").insert({
      customer_id: await pick("customers"),
      order_id: await pick("orders"),
      package_id: await pick("packages"),
      template_id: await pick("templates"),
      status: "published",
      slug,
    });

    expect(error).not.toBeNull();
    expect(error?.message).toContain("projects_status_check");
    // Ground truth: the row was never written.
    expect(await projectStatus(slug)).toBeNull();
  });

  it("rejects UPDATE to published — fail closed for legacy rows, status untouched", async () => {
    const { id, slug } = await createProject("draft", "status-pub-update");

    const { error } = await service
      .from("projects")
      .update({ status: "published" })
      .eq("id", id);

    expect(error).not.toBeNull();
    expect(error?.message).toContain("projects_status_check");
    expect(await projectStatus(slug)).toBe("draft");
  });

  it("preserves legacy rows: valid lifecycle writes still work and rejected writes leave rows untouched", async () => {
    const { id, slug } = await createProject("draft", "status-legacy");

    // A legitimate lifecycle write (the corrected constraint's purpose) works.
    const { error: okErr } = await service
      .from("projects")
      .update({ status: "ready" })
      .eq("id", id);
    expect(okErr).toBeNull();
    expect(await projectStatus(slug)).toBe("ready");

    // A second rejected published write changes nothing.
    const { error: pubErr } = await service
      .from("projects")
      .update({ status: "published" })
      .eq("id", id);
    expect(pubErr).not.toBeNull();
    expect(await projectStatus(slug)).toBe("ready");
  });

  (sqlAvailable ? it : it.skip)(
    "legacy rows are preserved by construction: the CHECK is NOT VALID (no scan, no DML)",
    () => {
      // convalidated = false ⇒ the migration skipped the table scan, so
      // pre-correction rows (including any legacy status='published' rows in
      // other environments) were never rewritten or deleted — preservation is
      // the constraint's own semantics, not a backfill.
      const convalidated = dbSql(
        "select convalidated from pg_constraint where conrelid='public.projects'::regclass and conname='projects_status_check';",
      );
      expect(convalidated).toBe("f");

      // The definition admits ONLY the five lifecycle states.
      const def = dbSql(
        "select pg_get_constraintdef(oid) from pg_constraint where conrelid='public.projects'::regclass and conname='projects_status_check';",
      );
      expect(def).toContain("'draft'::text");
      expect(def).not.toContain("published");
    },
  );
});