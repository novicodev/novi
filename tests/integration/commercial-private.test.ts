import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { anonClient, adminClient, serviceClient, uniqueSlug } from "./helpers";
import { loadTestEnv, assertLocalNoviStack, GuardError } from "../helpers/test-env";

/**
 * WU-2 commercial tables (sprint1-sales-machine): private-first RLS for
 * `customers`/`orders`/`projects` + the `published_invitations` secure view.
 * Asserts: anon cannot read the private tables; admin can; the view exposes ONLY
 * published rows and NEVER leaks `invitation_config`. Runs ONLY against the real
 * local Supabase stack on 553xx; if it is not reachable the suite skips with a
 * clear note and relies on SQL review instead. Never hangs for the stack.
 *
 * Constraint-correction note (migration 20260902000000, PR4): projects can no
 * longer carry status='published'. Publication is EVENT-owned: a project
 * reaches 'approved' and its EVENT carries status='published' (+ published_config
 * snapshot). Migration 20260902000003 made the public surface resolve through
 * the EVENT's publication state (`where e.status = 'published'`), so an
 * approved project WITH a published event DOES resolve publicly (project_id
 * populated, template_key via templates join), while a project with a
 * draft/unpublished event stays fail-closed. Legacy published events
 * (project_id IS NULL) still resolve — covered by the "legacy published
 * events" test below.
 */
const PRIVATE_TABLES = ["customers", "orders", "projects"] as const;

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

maybe("WU-2 commercial private-first RLS + published_invitations view", () => {
  let anon: SupabaseClient;
  let service: SupabaseClient;

  // Fixture ids (seeded via service_role in beforeAll, torn down in afterAll).
  let customerId: string;
  let orderId: string;
  let draftOrderId: string;
  let pubProjectSlug: string;
  let draftProjectSlug: string;
  let legacySlug: string;
  let pubEventId: string;

  beforeAll(async () => {
    anon = anonClient();
    service = serviceClient();

    // Reuse seeded catalog rows (WU-1) so FK targets exist.
    const tpl = await service
      .from("templates")
      .select("id")
      .eq("slug", "basic-event")
      .single();
    const pkg = await service
      .from("packages")
      .select("id")
      .eq("slug", "basico")
      .single();
    if (tpl.error || pkg.error) {
      throw new Error(`catalog seed missing: ${tpl.error?.message ?? pkg.error?.message}`);
    }
    const templateId = tpl.data!.id;
    const packageId = pkg.data!.id;

    const customer = await service
      .from("customers")
      .insert({ name: "Cliente WU2", email: "wu2@example.com", phone: "+5491100000000" })
      .select("id")
      .single();
    if (customer.error) throw new Error(`customer seed: ${customer.error.message}`);
    customerId = customer.data!.id;

    const order = await service
      .from("orders")
      .insert({ customer_id: customerId, package_id: packageId, total: 149000, currency: "COP" })
      .select("id")
      .single();
    if (order.error) throw new Error(`order seed: ${order.error.message}`);
    orderId = order.data!.id;

    pubProjectSlug = uniqueSlug("wu2-pub");
    const pubProject = await service
      .from("projects")
      .insert({
        customer_id: customerId,
        order_id: orderId,
        package_id: packageId,
        template_id: templateId,
        // 'approved' = max lifecycle state. Since migration 20260902000000 a
        // project can NEVER be 'published' (the corrected CHECK admits only the
        // five lifecycle states); its EVENT carries the published snapshot
        // (event-owned publication). This fixture proves the project-linked
        // branch of published_invitations is EVENT-owned: the approved project
        // with a PUBLISHED event DOES resolve publicly (20260902000003).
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
        slug: uniqueSlug("wu2-pub-evt"),
        name: "Evento Publicado WU2",
        type: "event",
        template: "basic-event-v1",
        status: "published",
        published_config: { hero: { title: "Publicado WU2" } },
        invitation_config: { secret: "LEAK_ME" },
      })
      .select("id")
      .single();
    if (pubEvent.error) throw new Error(`event seed: ${pubEvent.error.message}`);
    pubEventId = pubEvent.data!.id;

    draftProjectSlug = uniqueSlug("wu2-draft");
    const draftOrder = await service
      .from("orders")
      .insert({ customer_id: customerId, package_id: packageId, total: 149000, currency: "COP" })
      .select("id")
      .single();
    if (draftOrder.error) throw new Error(`draft order seed: ${draftOrder.error.message}`);
    draftOrderId = draftOrder.data!.id;
    const draftProject = await service
      .from("projects")
      .insert({
        customer_id: customerId,
        order_id: draftOrderId,
        package_id: packageId,
        template_id: templateId,
        status: "draft",
        slug: draftProjectSlug,
      })
      .select("id")
      .single();
    if (draftProject.error) throw new Error(`draft project seed: ${draftProject.error.message}`);

    await service
      .from("events")
      .insert({
        project_id: draftProject.data!.id,
        slug: uniqueSlug("wu2-draft-evt"),
        name: "Evento Borrador WU2",
        type: "event",
        template: "basic-event-v1",
        status: "draft",
        published_config: { hero: { title: "Borrador WU2" } },
        invitation_config: { secret: "LEAK_ME" },
      });

    legacySlug = uniqueSlug("wu2-legacy");
    await service
      .from("events")
      .insert({
        project_id: null,
        slug: legacySlug,
        name: "Legacy Publicado WU2",
        type: "event",
        template: "basic-event-v1",
        status: "published",
        published_config: { hero: { title: "Legacy WU2" } },
        invitation_config: { secret: "LEAK_ME" },
      });
  });

  afterAll(async () => {
    // Tear down in FK order (events → projects/orders → customer).
    await service.from("events").delete().like("slug", "wu2-%");
    await service.from("projects").delete().in("slug", [pubProjectSlug, draftProjectSlug]);
    await service.from("orders").delete().in("id", [orderId, draftOrderId]);
    await service.from("customers").delete().eq("id", customerId);
  });

  it("anonymous cannot select private tables (denied / no rows)", async () => {
    for (const table of PRIVATE_TABLES) {
      const { data, error } = await anon.from(table).select("*").limit(1);
      // Either a hard 42501 (table-level grant revoked) or zero rows — both mean
      // anon has no read access to the private table.
      const denied = error !== null || (data?.length ?? 0) === 0;
      expect(denied, `anon read of ${table} must be denied`).toBe(true);
    }
  });

  it("admin can read private tables (no permission error)", async () => {
    const admin = await adminClient();
    const { error } = await admin.from("customers").select("id").limit(1);
    expect(error, "admin should read customers").toBeNull();
  });

  it("admin can insert into a private table (and clean it up)", async () => {
    const admin = await adminClient();
    const created = await admin
      .from("customers")
      .insert({ name: "Admin Insert WU2", email: "admin-wu2@example.com", phone: "+5491100000001" })
      .select("id")
      .single();
    expect(created.error, "admin insert into customers").toBeNull();
    const id = created.data!.id;
    const read = await admin.from("customers").select("id").eq("id", id).maybeSingle();
    expect(read.data?.id).toBe(id);
    await service.from("customers").delete().eq("id", id);
  });

  it("a published EVENT on an approved project resolves publicly (event-owned publication)", async () => {
    // The published_invitations project branch filters e.status='published'
    // (migration 20260902000003 — publication is EVENT-owned). The event on
    // this fixture IS published, so the project resolves with the event's
    // gated snapshot; the project's own status ('approved') is irrelevant to
    // the public surface.
    const { data, error } = await anon
      .from("published_invitations")
      .select("*")
      .eq("slug", pubProjectSlug);
    expect(error, "anon view read").toBeNull();
    expect(data, "approved project with published event must resolve").toHaveLength(1);
    expect(data![0].project_id).toBeTruthy();
    expect(data![0].event_id).toBe(pubEventId);
    expect(data![0].published_config).toEqual({ hero: { title: "Publicado WU2" } });
    // CHAR-002: the view projects ONLY published_config — never the secret
    // invitation_config carried by the same event row.
    expect(data![0]).not.toHaveProperty("invitation_config");
    expect(data![0]).not.toHaveProperty("draft_config");
    expect(JSON.stringify(data![0])).not.toContain("LEAK_ME");
  });

  it("published_invitations hides draft projects from anon (0 rows)", async () => {
    const { data, error } = await anon
      .from("published_invitations")
      .select("*")
      .eq("slug", draftProjectSlug);
    expect(error, "anon view read").toBeNull();
    expect(data, "draft project must be invisible").toHaveLength(0);
  });

  it("published_invitations resolves legacy published events (project_id is null)", async () => {
    const { data, error } = await anon
      .from("published_invitations")
      .select("*")
      .eq("slug", legacySlug);
    expect(error, "anon legacy view read").toBeNull();
    expect(data, "legacy published event should be visible").toHaveLength(1);
    expect(data![0].project_id).toBeNull();
    expect(data![0].template_key).toBe("basic-event-v1");
    expect(data![0]).not.toHaveProperty("invitation_config");
  });

  it("no column-level leak: anon cannot select invitation_config from events (42501)", async () => {
    const { error } = await anon
      .from("events")
      .select("invitation_config")
      .eq("id", pubEventId);
    expect(error, "invitation_config must be column-private").not.toBeNull();
    expect((error as { code?: string } | null)?.code).toBe("42501");
  });
});

if (!reachable) {
  describe("WU-2 commercial-private (skipped — stack not reachable)", () => {
    it.skip(skipReason || "local novi stack not reachable", () => {});
  });
}
