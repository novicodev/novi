import { describe, it, expect } from "vitest";
import { anonClient, serviceClient, plainUserClient } from "./helpers";

function fakeHash(s: string) {
  // Deterministic 64-char hex-like for the text column — not actually HMAC
  return `${s}-${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
}

/**
 * Slice 3 task 3.3 RED→GREEN: client onboarding RPC + storage/RPC grants.
 * - RPC is service_role only (deny anon/authenticated)
 * - Idempotency hash UNIQUE returns original result
 * - Transaction atomic: invalid package leaves no partial rows
 * - RLS deny-by-default on client_onboarding_submissions
 */

describe("client_onboarding RPC: grants + RLS + atomicity", () => {
  it("anon and plain user are denied execute on create_client_project", async () => {
    const anon = anonClient();
    const plain = await plainUserClient();
    for (const client of [anon, plain]) {
      const { error } = await client.rpc("create_client_project", {
        p_project_id: crypto.randomUUID(),
        p_customer_name: "X",
        p_customer_email: null,
        p_customer_phone: null,
        p_package_id: crypto.randomUUID(),
        p_template_id: crypto.randomUUID(),
        p_form_answers: {},
        p_brief_definition_id: "brief-v2",
        p_brief_definition_version: 2,
        p_brief_content: { title: "T", summary: "S" },
        p_asset_paths: [],
        p_idempotency_hash: fakeHash("abcdefghijklmnop-1"),
      } as never);
      expect(error).not.toBeNull();
      // Postgres permission denied or function not found for non-service role
      expect(error?.message ?? "").toMatch(/permission|not found|denied/i);
    }
  });

  it("service_role creates atomically and idempotency returns same project_id", async () => {
    const service = serviceClient();
    const anon = anonClient();
    // fetch a valid package/template junction
    const { data: pkg } = await service.from("packages").select("id").limit(1).maybeSingle();
    const { data: tmpl } = await service.from("templates").select("id").limit(1).maybeSingle();
    expect(pkg?.id).toBeDefined();
    expect(tmpl?.id).toBeDefined();
    // ensure junction exists
    const { data: junc } = await service.from("package_templates").select("package_id").eq("package_id", pkg!.id).limit(1).maybeSingle();
    if (!junc) {
      await service.from("package_templates").insert({ package_id: pkg!.id, template_id: tmpl!.id });
    }
    const projectId = crypto.randomUUID();
    const hash = fakeHash(`integration-${Date.now()}`);
    const payload = {
      p_project_id: projectId,
      p_customer_name: "Integration Client",
      p_customer_email: "client@novi.test",
      p_customer_phone: null,
      p_package_id: pkg!.id,
      p_template_id: tmpl!.id,
      p_form_answers: { type: "boda" },
      p_brief_definition_id: "brief-v2",
      p_brief_definition_version: 2,
      p_brief_content: { title: "T", summary: "S", visualPreferences: ["minimalista"] },
      p_asset_paths: [],
      p_idempotency_hash: hash,
    } as never;
    const { data: first, error: e1 } = await service.rpc("create_client_project", payload);
    expect(e1).toBeNull();
    expect((first as { project_id: string }).project_id).toBe(projectId);

    const { data: project } = await service.from("projects").select("order_id").eq("id", projectId).single();
    const { data: order } = await service.from("orders").select("total").eq("id", project!.order_id).single();
    expect(order?.total).toBeNull();

    // idempotent repeat returns same result without duplicate
    const dup = { ...(payload as unknown as Record<string, unknown>), p_project_id: crypto.randomUUID() } as never;
    const { data: second, error: e2 } = await service.rpc("create_client_project", dup);
    expect(e2).toBeNull();
    expect((second as { project_id: string }).project_id).toBe(projectId);

    // RLS deny-by-default: anon cannot read the submissions table
    const { data: anonRows, error: anonErr } = await anon.from("client_onboarding_submissions").select("id").limit(1);
    // anon has no grants, so should error or get empty via RLS
    expect(anonRows?.length ?? 0).toBe(0);
    void anonErr;
  });

  it("invalid package leaves no partial rows (atomic rollback)", async () => {
    const service = serviceClient();
    const badHash = fakeHash(`bad-${Date.now()}`);
    const { error } = await service.rpc("create_client_project", {
      p_project_id: crypto.randomUUID(),
      p_customer_name: "Bad",
      p_customer_email: null,
      p_customer_phone: null,
      p_package_id: crypto.randomUUID(),
      p_template_id: crypto.randomUUID(),
      p_form_answers: {},
      p_brief_definition_id: "brief-v2",
      p_brief_definition_version: 2,
      p_brief_content: { title: "T", summary: "S" },
      p_asset_paths: [],
      p_idempotency_hash: badHash,
    } as never);
    expect(error).not.toBeNull();
    // no submission row persisted on failure
    const { data } = await service.from("client_onboarding_submissions").select("id").eq("idempotency_hash", badHash).maybeSingle();
    expect(data).toBeNull();
  });
});
