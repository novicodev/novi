import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { anonClient, serviceClient, randomUuid } from "./helpers";
import { loadTestEnv, assertLocalNoviStack, GuardError } from "../helpers/test-env";

/**
 * WU-4 create_project_draft RPC (sprint1-sales-machine): atomic
 * customer→order(draft)→project(draft)→event(draft) creation in ONE transaction
 * with a slug-suffix retry loop on unique_violation (23505). Asserts happy path,
 * collision → `-2`, invalid template/package + mismatch raise and roll back, and
 * anon unreachability. Local stack (553xx) only; skips when unreachable.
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

interface DraftResult {
  project_id: string;
  event_id: string;
  slug: string;
}

/** Base slug the RPC derives from `name + '-' + 'evento'` (mirrors generateSlug). */
function expectedBaseSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-evento";
}

maybe("create_project_draft RPC (WU-4)", () => {
  let service: SupabaseClient;
  let anon: SupabaseClient;
  let packageId: string;
  let packagePrice: number;
  let basicTemplateId: string;
  let editorialTemplateId: string;
  const tag = Date.now().toString(36);

  function payload(overrides: Record<string, unknown> = {}) {
    return {
      p_customer_name: `WU4 ${tag}`,
      p_customer_email: `wu4-${tag}@example.com`,
      p_customer_phone: "+5491100000000",
      p_package_id: packageId,
      p_template_id: basicTemplateId,
      p_event_type: "evento",
      p_event_celebrant: "Salomé Test",
      p_event_date: "2026-09-15",
      p_event_time: "19:30:00",
      p_event_location: "Salón Central",
      p_invitation_config: { hero: { title: "Mis XV" }, parents: { enabled: true } },
      ...overrides,
    };
  }

  beforeAll(async () => {
    service = serviceClient();
    anon = anonClient();
    const pkg = await service.from("packages").select("id, price").eq("slug", "basico").single();
    if (pkg.error) throw new Error(`catalog seed missing basico: ${pkg.error.message}`);
    packageId = pkg.data!.id;
    packagePrice = pkg.data!.price;

    const basic = await service.from("templates").select("id").eq("slug", "basic-event").single();
    const editorial = await service
      .from("templates")
      .select("id")
      .eq("slug", "editorial-calida")
      .single();
    if (basic.error || editorial.error) {
      throw new Error(
        `catalog seed missing templates: ${basic.error?.message ?? editorial.error?.message}`,
      );
    }
    basicTemplateId = basic.data!.id;
    editorialTemplateId = editorial.data!.id;
  });

  afterAll(async () => {
    const { data: customers } = await service.from("customers").select("id").like("name", "WU4 %");
    const customerIds = (customers ?? []).map((c) => c.id);
    if (customerIds.length === 0) return;
    const { data: projects } = await service
      .from("projects")
      .select("id")
      .in("customer_id", customerIds);
    const projectIds = (projects ?? []).map((p) => p.id);
    if (projectIds.length > 0) await service.from("events").delete().in("project_id", projectIds);
    await service.from("projects").delete().in("customer_id", customerIds);
    await service.from("orders").delete().in("customer_id", customerIds);
    await service.from("customers").delete().in("id", customerIds);
  });

  it("creates customer→order→project→event as draft and returns ids + slug", async () => {
    const name = `WU4 Happy ${tag}`;
    const res = await service.rpc("create_project_draft", payload({ p_customer_name: name }));

    expect(res.error, res.error?.message).toBeNull();
    const out = res.data as DraftResult;
    expect(out.project_id).toBeTruthy();
    expect(out.event_id).toBeTruthy();
    expect(out.slug).toBe(expectedBaseSlug(name));

    const customer = await service
      .from("customers")
      .select("id, name, email, phone")
      .eq("name", name)
      .single();
    expect(customer.error).toBeNull();
    expect(customer.data!.email).toBe(`wu4-${tag}@example.com`);

    const project = await service
      .from("projects")
      .select("customer_id, order_id, package_id, template_id, status, slug")
      .eq("id", out.project_id)
      .single();
    expect(project.error).toBeNull();
    expect(project.data!.status).toBe("draft");
    expect(project.data!.slug).toBe(out.slug);
    expect(project.data!.customer_id).toBe(customer.data!.id);
    expect(project.data!.package_id).toBe(packageId);
    expect(project.data!.template_id).toBe(basicTemplateId);

    const order = await service
      .from("orders")
      .select("customer_id, package_id, total, currency, status")
      .eq("id", project.data!.order_id)
      .single();
    expect(order.error).toBeNull();
    expect(order.data!.status).toBe("draft");
    expect(order.data!.total).toBe(packagePrice); // price snapshot from package
    expect(order.data!.currency).toBe("COP");
    expect(order.data!.customer_id).toBe(customer.data!.id);

    const event = await service
      .from("events")
      .select("project_id, status, type, celebrant, date, time, location, invitation_config")
      .eq("id", out.event_id)
      .single();
    expect(event.error).toBeNull();
    expect(event.data!.project_id).toBe(out.project_id);
    expect(event.data!.status).toBe("draft");
    expect(event.data!.type).toBe("evento");
    expect(event.data!.celebrant).toBe("Salomé Test");
    expect(event.data!.date).toBe("2026-09-15");
    expect(event.data!.time).toBe("19:30:00");
    expect(event.data!.location).toBe("Salón Central");
    expect(event.data!.invitation_config).toEqual({
      hero: { title: "Mis XV" },
      parents: { enabled: true },
    });
  });

  it("suffixes the project slug with -2 on collision (UNIQUE constraint drives retry)", async () => {
    const name = `WU4 Colision ${tag}`;
    const base = expectedBaseSlug(name);

    const first = await service.rpc("create_project_draft", payload({ p_customer_name: name }));
    expect(first.error, first.error?.message).toBeNull();
    expect((first.data as DraftResult).slug).toBe(base);

    const second = await service.rpc(
      "create_project_draft",
      payload({ p_customer_name: name, p_customer_email: `wu4-colision2-${tag}@example.com` }),
    );
    expect(second.error, second.error?.message).toBeNull();
    expect((second.data as DraftResult).slug).toBe(`${base}-2`);

    const { count } = await service
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("slug", base);
    expect(count ?? 0).toBe(1);
    const { count: suffixed } = await service
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("slug", `${base}-2`);
    expect(suffixed ?? 0).toBe(1);
  });

  it("rejects an unknown template_id and rolls back (no rows created)", async () => {
    const name = `WU4 BadTemplate ${tag}`;
    const res = await service.rpc(
      "create_project_draft",
      payload({ p_customer_name: name, p_template_id: randomUuid() }),
    );

    expect(res.error).not.toBeNull();
    expect((res.error as { code?: string } | null)?.code).toBe("P0001");
    expect(res.error!.message).toContain("Invalid template_id");

    const { count } = await service
      .from("customers")
      .select("id", { count: "exact", head: true })
      .eq("name", name);
    expect(count ?? 0).toBe(0); // atomic rollback — customer never landed
  });

  it("rejects an unknown package_id and rolls back", async () => {
    const name = `WU4 BadPackage ${tag}`;
    const res = await service.rpc(
      "create_project_draft",
      payload({ p_customer_name: name, p_package_id: randomUuid() }),
    );

    expect(res.error).not.toBeNull();
    expect((res.error as { code?: string } | null)?.code).toBe("P0001");
    expect(res.error!.message).toContain("Invalid package_id");

    const { count } = await service
      .from("customers")
      .select("id", { count: "exact", head: true })
      .eq("name", name);
    expect(count ?? 0).toBe(0);
  });

  it("rejects a template not available in the package and rolls back", async () => {
    const name = `WU4 Mismatch ${tag}`;
    const res = await service.rpc(
      "create_project_draft",
      payload({ p_customer_name: name, p_template_id: editorialTemplateId, p_package_id: packageId }),
    );

    expect(res.error).not.toBeNull();
    expect((res.error as { code?: string } | null)?.code).toBe("P0001");
    expect(res.error!.message).toContain("not available in package");

    const { count } = await service
      .from("customers")
      .select("id", { count: "exact", head: true })
      .eq("name", name);
    expect(count ?? 0).toBe(0);
  });

  it("is unreachable from anon (execute revoked from anon/public)", async () => {
    const name = `WU4 Anon ${tag}`;
    const res = await anon.rpc("create_project_draft", payload({ p_customer_name: name }));

    expect(res.error).not.toBeNull();
    const code = (res.error as { code?: string } | null)?.code ?? "";
    expect(["42501", "PGRST202"]).toContain(code);

    const { count } = await service
      .from("customers")
      .select("id", { count: "exact", head: true })
      .eq("name", name);
    expect(count ?? 0).toBe(0); // and nothing was created
  });
});

if (!reachable) {
  describe("create_project_draft RPC (skipped — stack not reachable)", () => {
    it.skip(skipReason || "local novi stack not reachable", () => {});
  });
}