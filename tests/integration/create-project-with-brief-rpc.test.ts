import { describe, it, expect, beforeAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  anonClient,
  adminClient,
  plainUserClient,
  serviceClient,
} from "./helpers";

/**
 * RPC `create_project_with_brief` — availability and security contract
 * (PR1 Slice 1, audit CRITICAL-1).
 *
 * The Server Action `createProjectWithBrief` calls this RPC for the atomic
 * Project + Event(form_answers) + ProjectBrief + Activity transaction, so the
 * migration MUST ship the function (before this fix it did not — the code path
 * was a guaranteed runtime failure). Tests:
 *  - service_role can execute it and the transaction writes all four rows;
 *  - an authenticated ADMIN can execute it directly (grant + RLS pass);
 *  - anon cannot execute it (execute revoked from anon/public);
 *  - a plain authenticated user fails closed (SECURITY INVOKER → admin-only
 *    RLS on every table touched).
 *
 * Depends on: migration 20260831000001 (project_brief_collaboration) with the
 * `create_project_with_brief` function + grants.
 */

let service: SupabaseClient;

interface FixtureRefs {
  customer_id: string;
  order_id: string;
  package_id: string;
  template_id: string;
}

async function fixtureRefs(): Promise<FixtureRefs> {
  const pick = async (table: string): Promise<string> => {
    const { data, error } = await service.from(table).select("id").limit(1).single();
    if (error || !data) {
      throw new Error(`no fixture row in ${table}: ${error?.message}`);
    }
    return data.id as string;
  };
  return {
    customer_id: await pick("customers"),
    order_id: await pick("orders"),
    package_id: await pick("packages"),
    template_id: await pick("templates"),
  };
}

function rpcParams(
  refs: FixtureRefs,
  slug: string,
): Record<string, unknown> {
  return {
    p_customer_id: refs.customer_id,
    p_order_id: refs.order_id,
    p_package_id: refs.package_id,
    p_template_id: refs.template_id,
    p_slug: slug,
    p_form_answers: { "event-type": "boda" },
    p_brief_title: "Brief RPC",
    p_brief_summary: "Resumen RPC",
    p_brief_content: {},
    p_definition_id: "brief-v1",
    p_definition_version: 1,
    p_actor_user_id: "00000000-0000-0000-0000-000000000000",
  };
}

beforeAll(() => {
  service = serviceClient();
});

describe("RPC: create_project_with_brief availability", () => {
  it("service_role executes the atomic create (project + event + brief + activity)", async () => {
    const refs = await fixtureRefs();
    const slug = `rpc-brief-${Date.now().toString(36)}`;

    const { data, error } = await service.rpc(
      "create_project_with_brief",
      rpcParams(refs, slug),
    );

    expect(error).toBeNull();
    expect(data).toBeTruthy();
    expect(data?.project_id).toBeTruthy();

    // Ground truth via the service client (bypasses RLS)
    const { data: project } = await service
      .from("projects")
      .select("id, status, slug")
      .eq("id", data.project_id)
      .single();
    expect(project?.status).toBe("draft");
    expect(project?.slug).toBe(slug);

    const { data: event } = await service
      .from("events")
      .select("project_id, form_answers")
      .eq("project_id", data.project_id)
      .single();
    expect(event?.project_id).toBe(data.project_id);
    expect(event?.form_answers).toEqual({ "event-type": "boda" });

    const { data: brief } = await service
      .from("project_briefs")
      .select("project_id, title, revision")
      .eq("project_id", data.project_id)
      .single();
    expect(brief?.title).toBe("Brief RPC");
    expect(brief?.revision).toBe(0);

    const { data: activity } = await service
      .from("project_activity")
      .select("project_id, event_type")
      .eq("project_id", data.project_id)
      .single();
    expect(activity?.event_type).toBe("project_created");

    // Cleanup — deleting the project cascades event/brief/activity rows.
    const { error: delErr } = await service
      .from("projects")
      .delete()
      .eq("id", data.project_id);
    expect(delErr).toBeNull();
  });

  it("an authenticated admin executes the atomic create directly", async () => {
    const refs = await fixtureRefs();
    const slug = `rpc-admin-${Date.now().toString(36)}`;
    const admin = await adminClient();

    const { data, error } = await admin.rpc(
      "create_project_with_brief",
      rpcParams(refs, slug),
    );

    expect(error).toBeNull();
    expect(data?.project_id).toBeTruthy();

    const { error: delErr } = await service
      .from("projects")
      .delete()
      .eq("id", data.project_id);
    expect(delErr).toBeNull();
  });
});

describe("RPC: create_project_with_brief security", () => {
  it("anon cannot execute the RPC (execute revoked from anon/public)", async () => {
    const refs = await fixtureRefs();
    const anon = anonClient();

    const { error } = await anon.rpc(
      "create_project_with_brief",
      rpcParams(refs, `rpc-anon-${Date.now().toString(36)}`),
    );

    expect(error).not.toBeNull();
  });

  it("a plain authenticated user fails closed (invoker RLS denies)", async () => {
    const refs = await fixtureRefs();
    const plain = await plainUserClient();

    const { error } = await plain.rpc(
      "create_project_with_brief",
      rpcParams(refs, `rpc-plain-${Date.now().toString(36)}`),
    );

    expect(error).not.toBeNull();
  });
});