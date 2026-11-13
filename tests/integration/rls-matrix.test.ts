import { describe, it, expect, beforeAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  anonClient,
  adminClient,
  plainUserClient,
  serviceClient,
  uniqueSlug,
} from "./helpers";
import { buildPublishableConfig } from "../helpers/invitation-fixtures";

/**
 * R3 "Matrix enforced by policy name" — the matrix is keyed to the ACTIVE
 * policy names from the lock-down migration (20260823000002):
 *   events public can read published only  (select, anon, status='published')
 *   events authenticated admin all          (all, authenticated, role=admin)
 *   service_requests authenticated select   (select, authenticated, role=admin)
 *   service_requests authenticated update
 * Assertions are behavioral (never policy counts): each test pins the exact
 * outcome the NAMED policy must produce, so a renamed/removed policy breaks
 * the corresponding test.
 */
describe("RLS matrix: events public can read published only", () => {
  let anon: SupabaseClient;
  let service: SupabaseClient;
  let publishedId: string;
  let draftId: string;

  beforeAll(async () => {
    anon = anonClient();
    service = serviceClient();
    const slugBase = `matrix-${Date.now().toString(36)}`;
    const published = await service
      .from("events")
      .insert({
        name: "Matriz publicado",
        slug: `${slugBase}-pub`,
        type: "event",
        template: "basic-event-v1",
        status: "published",
        draft_config: buildPublishableConfig("Matriz publicado"),
        published_config: buildPublishableConfig("Matriz publicado"),
      })
      .select("id")
      .single();
    const draft = await service
      .from("events")
      .insert({
        name: "Matriz borrador",
        slug: `${slugBase}-draft`,
        type: "event",
        template: "basic-event-v1",
        status: "draft",
        draft_config: buildPublishableConfig("Matriz borrador"),
      })
      .select("id")
      .single();
    if (published.error || draft.error) {
      throw new Error(`fixture insert failed: ${published.error?.message ?? draft.error?.message}`);
    }
    publishedId = published.data.id;
    draftId = draft.data.id;
  });

  it("anonymous reads a published event", async () => {
    const { data, error } = await anon
      .from("events")
      .select("id, status")
      .eq("id", publishedId);
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].status).toBe("published");
  });

  it("anonymous cannot read a draft event (RLS filters it out)", async () => {
    const { data, error } = await anon
      .from("events")
      .select("id")
      .eq("id", draftId);
    expect(error).toBeNull();
    expect(data).toHaveLength(0);
  });

  it("anonymous cannot mutate events (no insert/update/delete policy)", async () => {
    // update: RLS denies (error) or silently affects 0 rows — either way the
    // mutation must NOT persist (invariant is the security property).
    const { error: updErr } = await anon
      .from("events")
      .update({ name: "anon-injected" })
      .eq("id", draftId);
    const row = await service.from("events").select("name").eq("id", draftId).single();
    expect(row.data?.name).not.toBe("anon-injected");

    // insert: no insert policy → nothing lands, regardless of error surface
    const { error: insErr } = await anon.from("events").insert({
      name: "anon-insert",
      slug: uniqueSlug("anon-insert"),
      type: "event",
      template: "basic-event-v1",
      status: "draft",
      draft_config: buildPublishableConfig("anon-insert"),
    });
    const { count } = await service
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("name", "anon-insert");
    expect(count).toBe(0);
    // At least one of the two paths must have actually denied the write.
    expect(updErr !== null || insErr !== null).toBe(true);
  });

  // Column-level regression (CHAR-002 fix, migration 20260824000006):
  // `revoke select (draft_config) on public.events from anon` — RLS is
  // row-level only, so the column privilege is the draft_config boundary.
  it("anonymous select of draft_config is denied by column privilege (42501)", async () => {
    const { data, error } = await anon
      .from("events")
      .select("draft_config")
      .eq("id", publishedId);
    expect(error).not.toBeNull();
    expect((error as { code?: string } | null)?.code).toBe("42501");
    expect(data).toBeNull();
  });

  it("anonymous select=* never exposes draft_config (PostgREST observable outcome)", async () => {
    const { data, error } = await anon
      .from("events")
      .select("*")
      .eq("id", publishedId)
      .single();
    // PostgREST v14 either errors (42501 — `*` expands to the revoked
    // column) or returns rows with draft_config omitted. Both satisfy the
    // no-leak invariant; the spec treats this as an observable outcome, not
    // a declared guarantee.
    if (error) {
      expect((error as { code?: string } | null)?.code).toBe("42501");
      expect(data).toBeNull();
    } else {
      expect(data).not.toBeNull();
      expect(data).not.toHaveProperty("draft_config");
      expect(data).toHaveProperty("status", "published");
      expect(data).toHaveProperty("published_config");
    }
  });

  it("authenticated without admin role reads 0 rows of draft_config (row-level, not 42501)", async () => {
    const plain = await plainUserClient();
    const { data, error } = await plain
      .from("events")
      .select("draft_config")
      .eq("id", publishedId);
    // RLS filters the row; the column privilege is still granted to
    // authenticated — so no 42501, just zero rows (delta spec assumption).
    expect(error).toBeNull();
    expect(data).toHaveLength(0);
  });

  it("admin reads draft_config (column privilege intact for the editor role)", async () => {
    const admin = await adminClient();
    const { data, error } = await admin
      .from("events")
      .select("draft_config")
      .eq("id", publishedId)
      .maybeSingle();
    expect(error).toBeNull();
    expect(data).not.toBeNull();
    expect(data).toHaveProperty("draft_config");
  });

  it("service_role reads draft_config (ground truth — bypasses RLS, requires grants)", async () => {
    const { data, error } = await service
      .from("events")
      .select("draft_config")
      .eq("id", publishedId)
      .maybeSingle();
    expect(error).toBeNull();
    expect(data).not.toBeNull();
    expect(data).toHaveProperty("draft_config");
  });
});

describe("RLS matrix: events authenticated admin all", () => {
  let admin: SupabaseClient;
  let service: SupabaseClient;
  let adminEventId: string;

  beforeAll(async () => {
    admin = await adminClient();
    service = serviceClient();
  });

  it("admin performs full CRUD on events", async () => {
    const config = buildPublishableConfig("Admin CRUD");

    // Create
    const created = await admin
      .from("events")
      .insert({
        name: config.event.name,
        slug: uniqueSlug(config.event.slug),
        type: "event",
        template: "basic-event-v1",
        status: "draft",
        draft_config: config,
      })
      .select("id")
      .single();
    expect(created.error).toBeNull();
    adminEventId = created.data!.id;

    // Read (own + others' rows via admin policy)
    const read = await admin.from("events").select("id, status").eq("id", adminEventId).single();
    expect(read.error).toBeNull();
    expect(read.data?.status).toBe("draft");

    // Update
    const updated = await admin
      .from("events")
      .update({ name: "Admin CRUD editado" })
      .eq("id", adminEventId)
      .select("name")
      .single();
    expect(updated.error).toBeNull();
    expect(updated.data?.name).toBe("Admin CRUD editado");

    // Delete
    const removed = await admin.from("events").delete().eq("id", adminEventId).select("id");
    expect(removed.error).toBeNull();
    expect(removed.data).toHaveLength(1);
    const gone = await service.from("events").select("id").eq("id", adminEventId).maybeSingle();
    expect(gone.data).toBeNull();
  });

  it("authenticated user without admin role sees nothing and cannot mutate", async () => {
    const plain = await plainUserClient();

    // Seed an admin-owned row via service (bypasses RLS)
    const config = buildPublishableConfig("Vista plain");
    const seeded = await service
      .from("events")
      .insert({
        name: config.event.name,
        slug: uniqueSlug(config.event.slug),
        type: "event",
        template: "basic-event-v1",
        status: "draft",
        draft_config: config,
      })
      .select("id")
      .single();
    expect(seeded.error).toBeNull();
    const seededId = seeded.data!.id;

    // The admin-role policy filters every row for a non-admin session
    const read = await plain.from("events").select("id").eq("id", seededId);
    expect(read.error).toBeNull();
    expect(read.data).toHaveLength(0);

    const { error: updErr } = await plain
      .from("events")
      .update({ name: "plain-injected" })
      .eq("id", seededId);
    const row = await service.from("events").select("name").eq("id", seededId).single();
    expect(row.data?.name).not.toBe("plain-injected");
  });
});

describe("RLS matrix: service_requests authenticated select (admin inbox)", () => {
  let anon: SupabaseClient;
  let service: SupabaseClient;

  beforeAll(() => {
    anon = anonClient();
    service = serviceClient();
  });

  it("anonymous cannot read service requests (grants revoked by migration)", async () => {
    const { data, error } = await anon.from("service_requests").select("id");
    // The funnel migrations REVOKE anon SELECT on service_requests, so the
    // read fails (42501 permission denied) rather than returning rows.
    expect(error).not.toBeNull();
    expect(data).toBeNull();
  });

  it("admin reads service requests; non-admin reads nothing", async () => {
    const { error: seedErr } = await service.from("service_requests").insert({
      public_ref: `sol-${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`,
      idempotency_hash: crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 32),
      contact_name: "Consulta",
      contact_channel: "whatsapp",
      contact_value: "+54900000000",
      event_type: "boda",
      event_date: "2026-12-31",
      message: "Hola, quiero una invitación",
      consent_at: new Date().toISOString(),
      source: "landing",
      status: "new",
    });
    expect(seedErr).toBeNull();

    const admin = await adminClient();
    const adminRead = await admin.from("service_requests").select("id, status").limit(5);
    expect(adminRead.error).toBeNull();
    expect(adminRead.data!.length).toBeGreaterThan(0);

    const plain = await plainUserClient();
    const plainRead = await plain.from("service_requests").select("id");
    expect(plainRead.error).toBeNull();
    expect(plainRead.data).toHaveLength(0);
  });
});

describe("RLS matrix: guests (anon revoked + admin all) + get_guest_rsvp RPC", () => {
  let anon: SupabaseClient;
  let service: SupabaseClient;
  let publishedSlug: string;
  let draftSlug: string;
  let validToken: string;
  let draftToken: string;
  let unknownToken: string;

  /** 24-char url-safe token matching the DB check `^[A-Za-z0-9_-]{24,}$`. */
  function guestToken(prefix: string): string {
    const rnd = crypto.getRandomValues(new Uint8Array(12));
    const hex = Array.from(rnd, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${prefix}${hex}`.slice(0, 24);
  }

  beforeAll(async () => {
    anon = anonClient();
    service = serviceClient();
    const slugBase = `guests-${Date.now().toString(36)}`;
    const pubCfg = buildPublishableConfig("Invitados publicado");
    const published = await service
      .from("events")
      .insert({
        name: "Invitados publicado",
        slug: `${slugBase}-pub`,
        type: "event",
        template: "basic-event-v1",
        status: "published",
        draft_config: pubCfg,
        published_config: pubCfg,
      })
      .select("id, slug")
      .single();
    const draft = await service
      .from("events")
      .insert({
        name: "Invitados borrador",
        slug: `${slugBase}-draft`,
        type: "event",
        template: "basic-event-v1",
        status: "draft",
        draft_config: buildPublishableConfig("Invitados borrador"),
      })
      .select("id, slug")
      .single();
    if (published.error || draft.error) {
      throw new Error(`event fixture failed: ${published.error?.message ?? draft.error?.message}`);
    }
    publishedSlug = published.data.slug;
    draftSlug = draft.data.slug;
    validToken = guestToken("v");
    draftToken = guestToken("d");
    unknownToken = guestToken("x");

    // Seed guests via the service client (bypasses RLS). Guests are keyed by
    // SLUG (migration 20260825000003) — no events FK, no event_id column.
    // The published guest carries a treatment so the RPC round-trips the new
    // column (migration 20260825000006/00007); the draft guest stays NULL.
    // Both keep the default cupos=1 (migration 20260825000005/00008), which
    // the RPC also round-trips.
    const seed = await service.from("guests").insert([
      { slug: publishedSlug, token: validToken, name: "Invitada Confirmada", treatment: "a" },
      { slug: draftSlug, token: draftToken, name: "Invitado Borrador", treatment: null },
    ]);
    if (seed.error) throw new Error(`guest seed failed: ${seed.error.message}`);
  });

  it("anonymous select(*) on guests is denied with 42501 (CHAR-002 pin)", async () => {
    const { data, error } = await anon.from("guests").select("*").limit(1);
    expect(error).not.toBeNull();
    expect((error as { code?: string } | null)?.code).toBe("42501");
    expect(data).toBeNull();
  });

  it("anonymous get_guest_rsvp returns identity (guest_name, slug, treatment, cupos) for a valid token", async () => {
    const { data, error } = await anon.rpc("get_guest_rsvp", { p_token: validToken });
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0]).toEqual({
      guest_name: "Invitada Confirmada",
      slug: publishedSlug,
      treatment: "a",
      cupos: 1,
    });
  });

  it("anonymous get_guest_rsvp returns empty for an unknown token", async () => {
    const { data, error } = await anon.rpc("get_guest_rsvp", { p_token: unknownToken });
    expect(error).toBeNull();
    expect(data).toHaveLength(0);
  });

  it("a guest's token resolves regardless of event status — the RPC has NO published filter", async () => {
    // The draft event's guest resolves too: publication is the CALLER's
    // decision (novi's /[slug] page gates status='published' itself). This
    // REPLACES the pre-amendment "draft token returns empty" + "status flip"
    // tests, which pinned the removed published-join behavior. The NULL
    // treatment and default cupos also round-trip through the RPC.
    const { data, error } = await anon.rpc("get_guest_rsvp", { p_token: draftToken });
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0]).toEqual({
      guest_name: "Invitado Borrador",
      slug: draftSlug,
      treatment: null,
      cupos: 1,
    });
  });

  it("a published event's guest keeps resolving while the event is flipped to draft", async () => {
    // Live proof the RPC no longer gates on event status: flip the published
    // event to draft and the token STILL resolves (the /[slug] page's own
    // published gate is what would stop a draft from rendering).
    const publishedId = await publishedIdOf(service, publishedSlug);
    const flip = await service.from("events").update({ status: "draft" }).eq("id", publishedId);
    expect(flip.error).toBeNull();
    try {
      const { data, error } = await anon.rpc("get_guest_rsvp", { p_token: validToken });
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
      expect(data![0]).toEqual({
        guest_name: "Invitada Confirmada",
        slug: publishedSlug,
        treatment: "a",
        cupos: 1,
      });
    } finally {
      const restore = await service
        .from("events")
        .update({ status: "published" })
        .eq("id", publishedId);
      expect(restore.error).toBeNull();
    }
  });

  it("anonymous get_guest_rsvp returns empty for malformed tokens (short, non-url-safe, null)", async () => {
    // Short token (< 24 chars) — rejected by the guard regex.
    const short = await anon.rpc("get_guest_rsvp", { p_token: "short" });
    expect(short.error).toBeNull();
    expect(short.data).toHaveLength(0);

    // 24 chars but NOT url-safe (contains `!` outside [A-Za-z0-9_-]).
    const nonUrlSafe = await anon.rpc("get_guest_rsvp", { p_token: `${"a".repeat(23)}!` });
    expect(nonUrlSafe.error).toBeNull();
    expect(nonUrlSafe.data).toHaveLength(0);

    // NULL token — matches no row (never an existence oracle).
    const nullToken = await anon.rpc("get_guest_rsvp", { p_token: null });
    expect(nullToken.error).toBeNull();
    expect(nullToken.data).toHaveLength(0);
  });

  it("authenticated non-admin sees 0 rows of guests", async () => {
    const plain = await plainUserClient();
    const { data, error } = await plain.from("guests").select("id");
    expect(error).toBeNull();
    expect(data).toHaveLength(0);
  });

  it("authenticated non-admin cannot execute get_guest_rsvp (execute revoked from authenticated)", async () => {
    const plain = await plainUserClient();
    const { data, error } = await plain.rpc("get_guest_rsvp", { p_token: validToken });
    expect(error).not.toBeNull();
    expect((error as { code?: string } | null)?.code).toBe("42501");
    expect(data).toBeNull();
  });

  it("server-side administration performs full CRUD on guests and toggles status", async () => {
    const admin = serviceClient();
    const tok = guestToken("a");
    const created = await admin
      .from("guests")
      .insert({ slug: publishedSlug, token: tok, name: "Invitado Admin" })
      .select("id, status")
      .single();
    expect(created.error).toBeNull();
    expect(created.data?.status).toBe("pending");
    const guestId = created.data!.id;

    const read = await admin.from("guests").select("id, name").eq("id", guestId).single();
    expect(read.error).toBeNull();
    expect(read.data?.name).toBe("Invitado Admin");

    const toggled = await admin
      .from("guests")
      .update({ status: "confirmed" })
      .eq("id", guestId)
      .select("status")
      .single();
    expect(toggled.error).toBeNull();
    expect(toggled.data?.status).toBe("confirmed");

    const removed = await admin.from("guests").delete().eq("id", guestId).select("id");
    expect(removed.error).toBeNull();
    expect(removed.data).toHaveLength(1);
    const gone = await service.from("guests").select("id").eq("id", guestId).maybeSingle();
    expect(gone.data).toBeNull();
  });

  it("guest cupos defaults to 1, stores explicit seats, and CHECK rejects out-of-range", async () => {
    // Migration 20260825000005: `cupos integer not null default 1 check
    // (cupos between 1 and 999)` — pinned here so the column contract stays
    // observable in the matrix.
    const admin = serviceClient();

    const dflt = await admin
      .from("guests")
      .insert({ slug: publishedSlug, token: guestToken("q"), name: "Cupos Default" })
      .select("id, cupos")
      .single();
    expect(dflt.error).toBeNull();
    expect(dflt.data?.cupos).toBe(1);

    const explicit = await admin
      .from("guests")
      .insert({ slug: publishedSlug, token: guestToken("w"), name: "Cupos Cuatro", cupos: 4 })
      .select("id, cupos")
      .single();
    expect(explicit.error).toBeNull();
    expect(explicit.data?.cupos).toBe(4);

    const outOfRange = await admin
      .from("guests")
      .insert({ slug: publishedSlug, token: guestToken("z"), name: "Cupos Cero", cupos: 0 })
      .select("id");
    expect(outOfRange.error).not.toBeNull(); // CHECK cupos between 1 and 999

    // cleanup
    await admin.from("guests").delete().eq("id", dflt.data!.id);
    await admin.from("guests").delete().eq("id", explicit.data!.id);
  });

  it("guest treatment stores a|d|fam|grupo, defaults to NULL, and CHECK rejects others", async () => {
    // Migration 20260825000006: nullable `treatment` with a CHECK on the
    // salutation keys — pinned here so the column contract stays observable.
    const admin = serviceClient();

    const dflt = await admin
      .from("guests")
      .insert({ slug: publishedSlug, token: guestToken("r"), name: "Tratamiento Null" })
      .select("id, treatment")
      .single();
    expect(dflt.error).toBeNull();
    expect(dflt.data?.treatment).toBeNull();

    const withTreatment = await admin
      .from("guests")
      .insert({ slug: publishedSlug, token: guestToken("t"), name: "Tratamiento Fam", treatment: "fam" })
      .select("id, treatment")
      .single();
    expect(withTreatment.error).toBeNull();
    expect(withTreatment.data?.treatment).toBe("fam");

    const invalid = await admin
      .from("guests")
      .insert({ slug: publishedSlug, token: guestToken("y"), name: "Tratamiento Bad", treatment: "señora" })
      .select("id");
    expect(invalid.error).not.toBeNull(); // CHECK treatment in (a,d,fam,grupo)

    // cleanup
    await admin.from("guests").delete().eq("id", dflt.data!.id);
    await admin.from("guests").delete().eq("id", withTreatment.data!.id);
  });

  it("deleting an event leaves its guests behind (no FK — orphans survive)", async () => {
    // REPLACES the pre-amendment "event delete cascades guests" test: the FK
    // no longer exists (migration 20260825000003), so event deletion must NOT
    // remove the guest rows. Orphans are acceptable for MVP — the guest is
    // still resolvable by token + slug.
    const config = buildPublishableConfig("Huérfanos invitados");
    const created = await service
      .from("events")
      .insert({
        name: "Huérfanos invitados",
        slug: uniqueSlug(config.event.slug),
        type: "event",
        template: "basic-event-v1",
        status: "published",
        draft_config: config,
        published_config: config,
      })
      .select("id, slug")
      .single();
    expect(created.error).toBeNull();
    const eventId = created.data!.id;
    const eventSlug = created.data!.slug;

    const seed = await service.from("guests").insert([
      { slug: eventSlug, token: guestToken("o"), name: "Huérfano Uno" },
      { slug: eventSlug, token: guestToken("o"), name: "Huérfano Dos" },
    ]);
    expect(seed.error).toBeNull();

    const pre = await service
      .from("guests")
      .select("id", { count: "exact", head: true })
      .eq("slug", eventSlug);
    expect(pre.count).toBe(2);

    const removed = await service.from("events").delete().eq("id", eventId);
    expect(removed.error).toBeNull();

    // Orphan-survival proof: the guests still exist after the event delete.
    const post = await service
      .from("guests")
      .select("id", { count: "exact", head: true })
      .eq("slug", eventSlug);
    expect(post.error).toBeNull();
    expect(post.count).toBe(2);
  });
});

/** Resolve an event id by slug via the service client (test-local helper). */
async function publishedIdOf(
  service: SupabaseClient,
  slug: string
): Promise<string> {
  const { data, error } = await service
    .from("events")
    .select("id")
    .eq("slug", slug)
    .single();
  if (error || !data) throw new Error(`event lookup for ${slug} failed: ${error?.message}`);
  return data.id;
}

describe("#61 explicit Data API privileges", () => {
  it.each(["draft_config", "runtime_draft", "form_answers"])(
    "anon cannot select or filter sensitive events.%s", async (column) => {
      for (const query of [
        anonClient().from("events").select(column),
        anonClient().from("events").select("id").not(column, "is", null),
      ]) {
        const result = await query;
        expect(result.error?.code).toBe("42501");
        expect(result.data).toBeNull();
      }
    },
  );

  it.each(["customers", "orders", "project_assets", "project_payments"])(
    "%s distinguishes missing anon grants from non-admin RLS filtering", async (table) => {
      const anon = await anonClient().from(table).select("id");
      expect(anon.error?.code).toBe("42501");
      expect(anon.data).toBeNull();
      const plain = await (await plainUserClient()).from(table).select("id");
      expect(plain.error).toBeNull();
      expect(plain.data).toEqual([]);
      for (const client of [await adminClient(), serviceClient()]) {
        expect((await client.from(table).select("id").limit(1)).error).toBeNull();
      }
    },
  );

  it.each(["production_settings", "customer_id"])(
    "projects.%s remains inaccessible to anon", async (column) => {
      const result = await anonClient().from("projects").select(column);
      expect(result.error?.code).toBe("42501");
      expect(result.data).toBeNull();
    },
  );

  it("public RSVP RPCs work for their intended API roles including service_role", async () => {
    for (const client of [anonClient(), await plainUserClient(), await adminClient(), serviceClient()]) {
      const state = await client.rpc("get_guest_rsvp_state", { p_token: "invalid", p_slug: "missing" });
      expect(state.error).toBeNull();
      expect(state.data).toEqual([]);
      const submit = await client.rpc("submit_guest_rsvp", { p_token: "invalid", p_slug: "missing", p_status: "confirmed" });
      expect(submit.error).toBeNull();
    }
  });

  it("rate-limit RPC is denied to both authenticated roles and anon, permitted to service", async () => {
    const args = { p_fingerprint_hash: `grants-${crypto.randomUUID()}`, p_max_requests: 5, p_window_seconds: 60 };
    for (const client of [anonClient(), await plainUserClient(), await adminClient()]) {
      const result = await client.rpc("consume_service_request_rate_limit", args);
      expect(result.error?.code).toBe("42501");
      expect(result.data).toBeNull();
    }
    expect((await serviceClient().rpc("consume_service_request_rate_limit", args)).error).toBeNull();
  });
});
