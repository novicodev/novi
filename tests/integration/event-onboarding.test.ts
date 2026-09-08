import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, anonClient, serviceClient, uniqueSlug } from "./helpers";
import { loadTestEnv, assertLocalNoviStack, GuardError } from "../helpers/test-env";
import { buildCorrectedEventState } from "../../src/lib/onboarding/correction";

/**
 * WU-1 event-onboarding integration (Slice 1 — Fundación).
 *
 * Covers, against the REAL local Supabase stack (553xx):
 *  - migration idempotency: `events.form_answers` + `packages.capabilities` +
 *    RPC v2 re-applied twice (SQL via psql — the local stack's own postgres);
 *  - `events.form_answers` RLS no-fuga: anon 42501, `published_invitations`
 *    view never projects it (CHAR-002 pattern);
 *  - RPC v2: additive `p_form_answers` persisted atomically, `events.template`
 *    fixed to the SELECTED template's `definition_ref` (not the hardcoded
 *    default), anon execute denied, `pg_proc.prosecdef = f`, rollback on
 *    invalid template leaves no rows.
 * Skips cleanly when the stack is unreachable (same pattern as the other
 * integration suites); the psql-backed assertions additionally skip when
 * `psql` is not on PATH.
 */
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

// ── psql channel (local stack DB, SQL-level assertions) ─────────────────────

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

/** Re-apply one migration file verbatim (the "applied twice" scenario). */
function reapplyMigration(filename: string): void {
  execFileSync(
    "psql",
    [localDbUrl(), "-v", "ON_ERROR_STOP=1", "-f", join(process.cwd(), "supabase", "migrations", filename)],
    { encoding: "utf8", timeout: 60_000, stdio: "pipe" },
  );
}

const maybeSql = reachable && sqlAvailable ? describe : describe.skip;
const sqlSkipReason =
  !reachable ? skipReason : "psql not available on PATH — SQL-level assertions skipped";

interface DraftResult {
  project_id: string;
  event_id: string;
  slug: string;
}

// ── Migration idempotency + security posture (SQL via psql) ─────────────────

maybeSql("WU-1 migration idempotency + security posture (SQL)", () => {
  it("events.form_answers exists once and defaults to '{}' after re-apply", () => {
    reapplyMigration("20260829000017_events_form_answers.sql");
    reapplyMigration("20260829000017_events_form_answers.sql");
    // Historical migration 00017 intentionally rebuilds anon column grants.
    // Restore the newest publication boundary before concurrent suites query
    // the view; production applies these migrations in this same order.
    reapplyMigration("20260905051441_invitation_runtime_slice.sql");

    const cols = dbSql(
      "select column_name from information_schema.columns where table_name = 'events' and column_name = 'form_answers';",
    );
    expect(cols).toBe("form_answers"); // exists exactly once (a duplicate would print twice)

    const defaults = dbSql(
      "select column_default from information_schema.columns where table_name = 'events' and column_name = 'form_answers';",
    );
    expect(defaults).toContain("'{}'");

    const notNull = dbSql(
      "select is_nullable from information_schema.columns where table_name = 'events' and column_name = 'form_answers';",
    );
    expect(notNull).toBe("NO");
  });

  it("packages.capabilities exists and the seed is idempotent (re-apply leaves values unchanged)", () => {
    reapplyMigration("20260829000018_packages_capabilities.sql");
    reapplyMigration("20260829000018_packages_capabilities.sql");

    const values = dbSql(
      "select slug || '=' || capabilities::text from public.packages where slug in ('basico', 'premium') order by slug;",
    );
    expect(values).toContain("basico=[\"rsvp\"]");
    expect(values).toContain("premium=[\"rsvp\", \"hosts\", \"dress_code\", \"gifts\"]");
  });

  it("RPC v2 re-applies cleanly: single function, prosecdef=f, v1 signature gone", () => {
    reapplyMigration("20260829000019_rpc_create_project_draft_v2.sql");

    // Exactly one create_project_draft overload (v2 only — v1 was dropped).
    const count = dbSql(
      "select count(*) from pg_proc where proname = 'create_project_draft';",
    );
    expect(count).toBe("1");

    // SECURITY INVOKER → prosecdef = f (never SECURITY DEFINER).
    const prosecdef = dbSql(
      "select prosecdef from pg_proc where proname = 'create_project_draft';",
    );
    expect(prosecdef).toBe("f");

    // v2 carries p_form_answers (12-arg signature), v1 (11-arg) is gone.
    const args = dbSql(
      "select pg_get_function_identity_arguments(oid) from pg_proc where proname = 'create_project_draft';",
    );
    expect(args).toContain("p_form_answers");
    expect(args).not.toMatch(/text, text, text, uuid, uuid, text, text, date, time, text, jsonb$/);
  });
});

// ── form_answers RLS no-fuga (CHAR-002 pattern) ─────────────────────────────

maybe("WU-1 events.form_answers is private (never anon-readable)", () => {
  let anon: SupabaseClient;
  let service: SupabaseClient;
  let draftEventId: string;
  let pubEventId: string;
  let pubProjectSlug: string;
  let legacyPubSlug: string;
  const tag = Date.now().toString(36);

  beforeAll(async () => {
    anon = anonClient();
    service = serviceClient();

    const tpl = await service.from("templates").select("id").eq("slug", "basic-event").single();
    const pkg = await service.from("packages").select("id").eq("slug", "basico").single();
    if (tpl.error || pkg.error) throw new Error(`catalog seed missing: ${tpl.error?.message}`);
    const templateId = tpl.data!.id;
    const packageId = pkg.data!.id;

    const customer = await service
      .from("customers")
      .insert({ name: `WU1 ${tag}`, email: `wu1-${tag}@example.com`, phone: "+5491100000000" })
      .select("id")
      .single();
    if (customer.error) throw new Error(`customer seed: ${customer.error.message}`);

    const order = await service
      .from("orders")
      .insert({ customer_id: customer.data!.id, package_id: packageId, total: 149000, currency: "COP" })
      .select("id")
      .single();

    const slug = uniqueSlug("wu1-nofuga");
    const project = await service
      .from("projects")
      .insert({
        customer_id: customer.data!.id,
        order_id: order.data!.id,
        package_id: packageId,
        template_id: templateId,
        status: "draft",
        slug,
      })
      .select("id")
      .single();
    if (project.error) throw new Error(`project seed: ${project.error.message}`);

    const draftEvent = await service
      .from("events")
      .insert({
        project_id: project.data!.id,
        slug: uniqueSlug("wu1-draft-evt"),
        name: "Evento WU1",
        type: "boda",
        template: "basic-event-v1",
        status: "draft",
        invitation_config: { hero: { title: "WU1" } },
        form_answers: { type: "boda", guestCount: "120", coupleNames: "Ana y Luis" },
      })
      .select("id")
      .single();
    if (draftEvent.error) throw new Error(`draft event seed: ${draftEvent.error.message}`);
    draftEventId = draftEvent.data!.id;

    // A published EVENT on an approved project with form_answers — the view
    // must not leak the answers. The project itself is 'approved' (the max
    // lifecycle state): since migration 20260902000000 a project can never be
    // 'published' — the published EVENT IS the event-owned publication surface
    // (20260902000003), so this project DOES resolve publicly while the
    // view still projects ONLY published_config.
    pubProjectSlug = uniqueSlug("wu1-pub");
    const pubOrder = await service
      .from("orders")
      .insert({ customer_id: customer.data!.id, package_id: packageId, total: 149000, currency: "COP" })
      .select("id")
      .single();
    if (pubOrder.error) throw new Error(`published order seed: ${pubOrder.error.message}`);
    const pubProject = await service
      .from("projects")
      .insert({
        customer_id: customer.data!.id,
        order_id: pubOrder.data!.id,
        package_id: packageId,
        template_id: templateId,
        status: "approved",
        slug: pubProjectSlug,
      })
      .select("id")
      .single();
    if (pubProject.error) throw new Error(`project seed: ${pubProject.error.message}`);

    const pubEvent = await service
      .from("events")
      .insert({
        project_id: pubProject.data!.id,
        slug: uniqueSlug("wu1-pub-evt"),
        name: "Publicado WU1",
        type: "boda",
        template: "basic-event-v1",
        status: "published",
        published_config: { hero: { title: "Publicado WU1" } },
        invitation_config: { hero: { title: "Publicado WU1" } },
        form_answers: { type: "boda", coupleNames: "SECRET_NAMES" },
      })
      .select("id")
      .single();
    if (pubEvent.error) throw new Error(`published event seed: ${pubEvent.error.message}`);
    pubEventId = pubEvent.data!.id;

    // A LEGACY published event (project_id IS NULL) — the UNION ALL branch of
    // published_invitations, preserved for legacy invites (events with no
    // project link keep resolving exactly as before). Carries secret
    // form_answers + invitation_config: the view must project ONLY
    // published_config and never leak them.
    legacyPubSlug = uniqueSlug("wu1-legacy-pub");
    const legacyEvent = await service
      .from("events")
      .insert({
        project_id: null,
        slug: legacyPubSlug,
        name: "Legacy Publicado WU1",
        type: "boda",
        template: "basic-event-v1",
        status: "published",
        published_config: { hero: { title: "Legacy Publicado WU1" } },
        invitation_config: { hero: { title: "Legacy Publicado WU1" } },
        form_answers: { type: "boda", coupleNames: "SECRET_NAMES" },
      })
      .select("id")
      .single();
    if (legacyEvent.error) throw new Error(`legacy event seed: ${legacyEvent.error.message}`);
  });

  afterAll(async () => {
    await service.from("events").delete().like("slug", "wu1-%");
    await service.from("projects").delete().like("slug", "wu1-%");
    await service.from("orders").delete().like("total", "149000").gte("created_at", "2026-08-28");
    await service.from("customers").delete().like("name", "WU1 %");
  });

  it("anon selecting form_answers directly is denied (42501)", async () => {
    const { error } = await anon.from("events").select("form_answers").eq("id", draftEventId).maybeSingle();
    expect(error, "form_answers must be column-private for anon").not.toBeNull();
    expect((error as { code?: string } | null)?.code).toBe("42501");
  });

  it("anon can still read the public surface (project_id) — only answers are private", async () => {
    // Draft rows are RLS-filtered; the published event proves the column-level
    // grant survives the revoke (CHAR-002 surface: project_id stays readable).
    const { data, error } = await anon.from("events").select("project_id").eq("id", pubEventId).maybeSingle();
    expect(error, "project_id stays anon-readable (CHAR-002 surface)").toBeNull();
    expect(data?.project_id).toBeTruthy();
  });

  it("published_invitations never projects form_answers (security_invoker view)", async () => {
    // The legacy-event branch (project_id IS NULL, status='published') is the
    // live public channel; project-linked rows are legacy-only since the
    // constraint correction. Either way the view projects ONLY published_config.
    const { data, error } = await anon
      .from("published_invitations")
      .select("*")
      .eq("slug", legacyPubSlug);
    expect(error, "anon view read").toBeNull();
    expect(data, "legacy published event should be visible").toHaveLength(1);
    expect(data![0].published_config).toBeDefined();
    expect(data![0]).not.toHaveProperty("form_answers");
    expect(data![0]).not.toHaveProperty("invitation_config");
    expect(JSON.stringify(data![0])).not.toContain("SECRET_NAMES");
  });
});

// ── RPC v2: additive p_form_answers + events.template fix ───────────────────

maybe("WU-1 create_project_draft v2 RPC (answers + template fix)", () => {
  let service: SupabaseClient;
  let anon: SupabaseClient;
  let premiumPackageId: string;
  let editorialTemplateId: string;
  const tag = Date.now().toString(36);

  function payload(overrides: Record<string, unknown> = {}) {
    return {
      p_customer_name: `WU1RPC ${tag}`,
      p_customer_email: `wu1rpc-${tag}@example.com`,
      p_customer_phone: "+5491100000000",
      p_package_id: premiumPackageId,
      p_template_id: editorialTemplateId,
      p_event_type: "boda",
      p_event_celebrant: "Ana y Luis",
      p_event_date: "2030-06-15",
      p_event_time: "19:30:00",
      p_event_location: "Salón Central",
      p_invitation_config: {
        event: { name: "", slug: "", type: "boda", date: "2030-06-15", time: "19:30", location: "Salón Central" },
        hero: { title: "Nuestra boda" },
        countdown: { enabled: true, targetDate: null, title: null },
        gallery: [],
        location: { name: null, address: "Av. Siempre Viva 742", mapsUrl: null, description: null },
        rsvp: { enabled: true, text: null, whatsappNumber: null },
        theme: { primaryColor: "#a8763e" },
      },
      p_form_answers: { type: "boda", coupleNames: "Ana y Luis", guestCount: "120", address: "Av. Siempre Viva 742" },
      ...overrides,
    };
  }

  beforeAll(async () => {
    service = serviceClient();
    anon = anonClient();
    const premium = await service.from("packages").select("id").eq("slug", "premium").single();
    if (premium.error) throw new Error(`catalog seed missing premium: ${premium.error.message}`);
    premiumPackageId = premium.data!.id;
    const editorial = await service.from("templates").select("id").eq("slug", "editorial-calida").single();
    if (editorial.error) throw new Error(`catalog seed missing editorial-calida: ${editorial.error.message}`);
    editorialTemplateId = editorial.data!.id;
  });

  afterAll(async () => {
    const { data: customers } = await service.from("customers").select("id").like("name", "WU1RPC %");
    const customerIds = (customers ?? []).map((c) => c.id);
    if (customerIds.length === 0) return;
    const { data: projects } = await service.from("projects").select("id").in("customer_id", customerIds);
    const projectIds = (projects ?? []).map((p) => p.id);
    if (projectIds.length > 0) await service.from("events").delete().in("project_id", projectIds);
    await service.from("projects").delete().in("customer_id", customerIds);
    await service.from("orders").delete().in("customer_id", customerIds);
    await service.from("customers").delete().in("id", customerIds);
  });

  it("persists form_answers + derived config atomically and fixes events.template", async () => {
    const res = await service.rpc(
      "create_project_draft",
      payload({ p_customer_email: `wu1rpc-happy-${tag}@example.com` }),
    );
    expect(res.error, res.error?.message).toBeNull();
    const out = res.data as DraftResult;
    expect(out.project_id).toBeTruthy();
    expect(out.event_id).toBeTruthy();

    const event = await service
      .from("events")
      .select("project_id, form_answers, invitation_config, template")
      .eq("id", out.event_id)
      .single();
    expect(event.error).toBeNull();
    // Canonical answers persisted verbatim (R4 / event-management R1).
    expect(event.data!.form_answers).toEqual({
      type: "boda",
      coupleNames: "Ana y Luis",
      guestCount: "120",
      address: "Av. Siempre Viva 742",
    });
    // Derived config passed through untouched by the RPC (transform-only writer).
    expect((event.data!.invitation_config as { hero: { title: string } }).hero.title).toBe(
      "Nuestra boda",
    );
    // events.template = the SELECTED template's definition_ref (template fix).
    expect(event.data!.template).toBe("editorial-calida-v1");
  });

  it("keeps working for v1 callers (p_form_answers omitted → default '{}')", async () => {
    const { p_form_answers, ...v1Payload } = payload({
      p_customer_email: `wu1rpc-v1-${tag}@example.com`,
    });
    expect(p_form_answers).toBeDefined(); // the v2 payload carries it; a v1 caller omits it
    const res = await service.rpc("create_project_draft", v1Payload);
    expect(res.error, res.error?.message).toBeNull();
    const out = res.data as DraftResult;
    const event = await service.from("events").select("form_answers").eq("id", out.event_id).single();
    expect(event.error).toBeNull();
    expect(event.data!.form_answers).toEqual({});
  });

  it("is unreachable from anon (execute revoked from anon/public)", async () => {
    const res = await anon.rpc(
      "create_project_draft",
      payload({ p_customer_email: `wu1rpc-anon-${tag}@example.com` }),
    );
    expect(res.error).not.toBeNull();
    const code = (res.error as { code?: string } | null)?.code ?? "";
    expect(["42501", "PGRST202"]).toContain(code);

    const { count } = await service
      .from("customers")
      .select("id", { count: "exact", head: true })
      .eq("email", `wu1rpc-anon-${tag}@example.com`);
    expect(count ?? 0).toBe(0); // nothing was created
  });

  it("rolls back the whole transaction on an invalid template (no partial rows)", async () => {
    const { p_form_answers, ...rest } = payload({
      p_customer_email: `wu1rpc-rollback-${tag}@example.com`,
    });
    expect(p_form_answers).toBeDefined(); // v2 payload carries it; omitted here on purpose
    const res = await service.rpc("create_project_draft", {
      ...rest,
      p_template_id: "00000000-0000-4000-8000-000000000000",
    });
    expect(res.error).not.toBeNull();
    expect((res.error as { code?: string } | null)?.code).toBe("P0001");

    const { count } = await service
      .from("customers")
      .select("id", { count: "exact", head: true })
      .eq("email", `wu1rpc-rollback-${tag}@example.com`);
    expect(count ?? 0).toBe(0); // atomic rollback — customer never landed
  });

  it("rejects a non-object p_form_answers (shape guard): array/string refused, '{}' accepted", async () => {
    // Array — must be refused by the inline jsonb_typeof guard (P0001).
    const arrRes = await service.rpc("create_project_draft", {
      ...payload({ p_customer_email: `wu1rpc-shape-arr-${tag}@example.com` }),
      p_form_answers: [1, 2],
    });
    expect(arrRes.error, "array p_form_answers must be rejected").not.toBeNull();
    expect((arrRes.error as { code?: string } | null)?.code).toBe("P0001");
    expect((arrRes.error as { message?: string } | null)?.message).toMatch(
      /p_form_answers must be a jsonb object/i,
    );

    // String scalar — same guard.
    const strRes = await service.rpc("create_project_draft", {
      ...payload({ p_customer_email: `wu1rpc-shape-str-${tag}@example.com` }),
      p_form_answers: "str",
    });
    expect(strRes.error, "string p_form_answers must be rejected").not.toBeNull();
    expect((strRes.error as { code?: string } | null)?.code).toBe("P0001");

    // Empty object — still valid (the DEFAULT a v1 caller gets).
    const emptyRes = await service.rpc("create_project_draft", {
      ...payload({ p_customer_email: `wu1rpc-shape-empty-${tag}@example.com` }),
      p_form_answers: {},
    });
    expect(emptyRes.error, emptyRes.error?.message).toBeNull();
    const emptyOut = emptyRes.data as DraftResult;
    const evt = await service
      .from("events")
      .select("form_answers")
      .eq("id", emptyOut.event_id)
      .single();
    expect(evt.error).toBeNull();
    expect(evt.data!.form_answers).toEqual({});

    // Rejected calls created nothing (the guard fires before any insert, and
    // the whole RPC is one transaction regardless).
    const { count } = await service
      .from("customers")
      .select("id", { count: "exact", head: true })
      .in("email", [
        `wu1rpc-shape-arr-${tag}@example.com`,
        `wu1rpc-shape-str-${tag}@example.com`,
      ]);
    expect(count ?? 0).toBe(0);
  });
});

// ── WU-3: correctProjectEventAnswers — unidirectional deterministic sync ────
// The admin corrects the INPUT (answers/structured data); the system re-derives
// the OUTPUT (invitation_config) through the SAME pure transforms the action
// uses (buildCorrectedEventState). This suite proves the DB-level contract the
// action relies on against the REAL stack: the ADMIN session (the same RLS
// write path getAuthorizedClient uses) can read form_answers + write the
// correction atomically, both blobs stay byte-consistent with the transform
// output (never hand-edited), and anon STILL cannot read form_answers after
// the correction (no RLS no-fuga regression).
// Import of src pure modules via the "@" alias (integration vitest config now
// mirrors the root alias) — the transform output is computed by the SAME
// production code correctProjectEventAnswers runs.

maybe("WU-3 admin correction — form_answers → transform → invitation_config (sync)", () => {
  let service: SupabaseClient;
  let anon: SupabaseClient;
  let admin: SupabaseClient;
  let basicoPackageId: string;
  let basicTemplateId: string;
  const tag = Date.now().toString(36);

  function payload(overrides: Record<string, unknown> = {}) {
    return {
      p_customer_name: `WU3 ${tag}`,
      p_customer_email: `wu3-${tag}@example.com`,
      p_customer_phone: "+5491100000000",
      p_package_id: basicoPackageId,
      p_template_id: basicTemplateId,
      p_event_type: "boda",
      p_event_celebrant: "Ana y Luis",
      p_event_date: "2030-06-15",
      p_event_time: "19:30:00",
      p_event_location: "Salón A",
      p_invitation_config: {
        event: { name: "", slug: "", type: "boda", date: "2030-06-15", time: "19:30", location: "Salón A" },
        hero: { title: "Nuestra boda" },
        countdown: { enabled: true, targetDate: null, title: null },
        gallery: [],
        location: { name: null, address: "Av. Siempre Viva 742", mapsUrl: null, description: null },
        rsvp: { enabled: true, text: null, whatsappNumber: null },
        theme: { primaryColor: "#a8763e" },
      },
      p_form_answers: {
        type: "boda",
        coupleNames: "Ana y Luis",
        date: "2030-06-15",
        time: "19:30",
        location: "Salón A",
        guestCount: "50",
      },
      ...overrides,
    };
  }

  beforeAll(async () => {
    service = serviceClient();
    anon = anonClient();
    admin = await adminClient();
    const pkg = await service.from("packages").select("id").eq("slug", "basico").single();
    if (pkg.error) throw new Error(`catalog seed missing basico: ${pkg.error.message}`);
    basicoPackageId = pkg.data!.id;
    const tpl = await service.from("templates").select("id").eq("slug", "basic-event").single();
    if (tpl.error) throw new Error(`catalog seed missing basic-event: ${tpl.error.message}`);
    basicTemplateId = tpl.data!.id;
  });

  afterAll(async () => {
    const { data: customers } = await service.from("customers").select("id").like("name", "WU3 %");
    const customerIds = (customers ?? []).map((c) => c.id);
    if (customerIds.length === 0) return;
    const { data: projects } = await service.from("projects").select("id").in("customer_id", customerIds);
    const projectIds = (projects ?? []).map((p) => p.id);
    if (projectIds.length > 0) await service.from("events").delete().in("project_id", projectIds);
    await service.from("projects").delete().in("customer_id", customerIds);
    await service.from("orders").delete().in("customer_id", customerIds);
    await service.from("customers").delete().in("id", customerIds);
  });

  it("admin correction (guestCount 50→120 + Salón A→Jardín) re-derives the config; both blobs stay consistent", async () => {
    // 1. Seed a project event through the RPC v2 (canonical answers persisted).
    const res = await service.rpc("create_project_draft", payload());
    expect(res.error, res.error?.message).toBeNull();
    const out = res.data as DraftResult;

    const event = await service
      .from("events")
      .select("name, slug, template")
      .eq("id", out.event_id)
      .single();
    expect(event.error).toBeNull();
    // RPC fix: events.template = definition_ref of the selected template.
    expect(event.data!.template).toBe("basic-event-v1");

    // 2. Corrected answers (guestCount 50→120, location Salón A→Jardín) —
    //    the SAME pure function correctProjectEventAnswers runs.
    const correctedAnswers = {
      type: "boda",
      coupleNames: "Ana y Luis",
      date: "2030-06-15",
      time: "19:30",
      location: "Jardín",
      guestCount: "120",
    };
    const state = buildCorrectedEventState({
      eventType: "boda",
      templateKey: event.data!.template,
      answers: correctedAnswers,
      eventIdentity: { name: event.data!.name, slug: event.data!.slug },
    });

    // 3. Apply the atomic correction through the ADMIN client — the same RLS
    //    write path the action's getAuthorizedClient uses (admin policy).
    const upd = await admin
      .from("events")
      .update({
        form_answers: state.form_answers,
        celebrant: state.celebrant,
        date: state.date,
        time: state.time,
        location: state.location,
        invitation_config: state.invitation_config,
      })
      .eq("id", out.event_id);
    expect(upd.error, upd.error?.message).toBeNull();

    // 4. Read back ground truth: BOTH blobs are byte-consistent with the
    //    transform output (derived, never hand-edited) — and the structured
    //    columns updated together (one atomic UPDATE, no partial write).
    const row = await service
      .from("events")
      .select("form_answers, invitation_config, celebrant, date, time, location")
      .eq("id", out.event_id)
      .single();
    expect(row.error).toBeNull();
    expect(row.data!.form_answers).toEqual(state.form_answers);
    expect(row.data!.form_answers).toMatchObject({ guestCount: "120", location: "Jardín" });
    expect(row.data!.invitation_config).toEqual(state.invitation_config);
    expect((row.data!.invitation_config as { event: { location: string } }).event.location).toBe("Jardín");
    expect(row.data!.location).toBe("Jardín");
    expect(row.data!.celebrant).toBeNull(); // boda coupleNames is B-canonical
    expect(row.data!.date).toBe("2030-06-15");

    // 5. No RLS no-fuga regression: anon still cannot read form_answers.
    const anonRead = await anon.from("events").select("form_answers").eq("id", out.event_id).maybeSingle();
    expect((anonRead.error as { code?: string } | null)?.code).toBe("42501");
  });
});

if (!reachable) {
  describe("WU-1 event-onboarding (skipped — stack not reachable)", () => {
    it.skip(skipReason || "local novi stack not reachable", () => {});
  });
}

if (!sqlAvailable) {
  describe("WU-1 SQL assertions (skipped — psql missing)", () => {
    it.skip(sqlSkipReason || "psql not on PATH", () => {});
  });
}
