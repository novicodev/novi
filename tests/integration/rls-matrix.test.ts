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

  it("service_role reads draft_config (ground truth — bypasses grants)", async () => {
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