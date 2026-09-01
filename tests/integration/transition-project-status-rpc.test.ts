import { describe, it, expect, beforeAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  anonClient,
  adminClient,
  plainUserClient,
  serviceClient,
  uniqueSlug,
} from "./helpers";

/**
 * RPC `transition_project_status` — availability, security, and ATOMICITY
 * (verify WARNING-1 fix).
 *
 * The Server Action `transitionProjectStatus` calls this RPC so the guarded
 * status UPDATE and the actor-attributed `project_activity` INSERT run in ONE
 * transaction: the status can never change without an audit entry, and a
 * failed activity write rolls the status change back. Tests:
 *  - service_role executes a valid transition and writes BOTH rows;
 *  - an authenticated ADMIN can execute it directly (grant + RLS pass);
 *  - anon cannot execute it (execute revoked from anon/public);
 *  - a plain authenticated user fails closed (SECURITY INVOKER → admin-only
 *    RLS on projects/project_activity);
 *  - invalid transitions (published, backward, unknown project, missing
 *    actor) fail WITHOUT changing the status and WITHOUT writing activity.
 *
 * Depends on: migration 20260901000000 (transition_project_status function +
 * grants).
 */

let service: SupabaseClient;

/** Create a fixture draft project via the service client (bypasses RLS). */
async function createDraftProject(base: string): Promise<string> {
  const pick = async (table: string): Promise<string> => {
    const { data, error } = await service.from(table).select("id").limit(1).single();
    if (error || !data) throw new Error(`no fixture row in ${table}: ${error?.message}`);
    return data.id as string;
  };
  const { data, error } = await service
    .from("projects")
    .insert({
      customer_id: await pick("customers"),
      order_id: await pick("orders"),
      package_id: await pick("packages"),
      template_id: await pick("templates"),
      status: "draft",
      slug: uniqueSlug(base),
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`fixture project insert failed: ${error?.message}`);
  return data.id;
}

/** Ground-truth status read via the service client. */
async function projectStatus(id: string): Promise<string | null> {
  const { data } = await service
    .from("projects")
    .select("status")
    .eq("id", id)
    .maybeSingle();
  return (data?.status as string | null) ?? null;
}

/** Ground-truth activity rows for a project (append-only log). */
async function activityFor(id: string): Promise<Array<Record<string, unknown>>> {
  const { data } = await service
    .from("project_activity")
    .select("event_type, metadata, actor_user_id")
    .eq("project_id", id);
  return (data as Array<Record<string, unknown>>) ?? [];
}

const TEST_ACTOR = "00000000-0000-0000-0000-000000000000";

beforeAll(() => {
  service = serviceClient();
});

describe("RPC: transition_project_status availability", () => {
  it("service_role executes a valid transition and writes BOTH the status and the audit row", async () => {
    const id = await createDraftProject("trx-ok");

    const { data, error } = await service.rpc("transition_project_status", {
      p_project_id: id,
      p_target_status: "ready",
      p_expected_status: "draft",
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).toBeNull();
    expect(data).toEqual({ project_id: id, status: "ready" });

    // Both writes committed in the same transaction.
    expect(await projectStatus(id)).toBe("ready");
    const activity = await activityFor(id);
    expect(activity).toHaveLength(1);
    expect(activity[0]).toMatchObject({
      event_type: "project_status_changed",
      metadata: { from: "draft", to: "ready" },
      actor_user_id: TEST_ACTOR,
    });
  });

  it("an authenticated admin executes the transition directly (grant + RLS)", async () => {
    const id = await createDraftProject("trx-admin");
    const admin = await adminClient();

    const { data, error } = await admin.rpc("transition_project_status", {
      p_project_id: id,
      p_target_status: "ready",
      p_expected_status: "draft",
    });

    expect(error).toBeNull();
    expect(data?.status).toBe("ready");
    expect(await projectStatus(id)).toBe("ready");
    // The actor falls back to auth.uid() for a direct authenticated caller.
    expect((await activityFor(id))[0]?.actor_user_id).toBeTruthy();
  });
});

describe("RPC: transition_project_status security", () => {
  it("anon cannot execute the RPC (execute revoked from anon/public)", async () => {
    const id = await createDraftProject("trx-anon");

    const { error } = await anonClient().rpc("transition_project_status", {
      p_project_id: id,
      p_target_status: "ready",
      p_expected_status: "draft",
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).not.toBeNull();
    expect(await projectStatus(id)).toBe("draft");
  });

  it("a plain authenticated user fails closed (invoker RLS denies)", async () => {
    const id = await createDraftProject("trx-plain");
    const plain = await plainUserClient();

    const { error } = await plain.rpc("transition_project_status", {
      p_project_id: id,
      p_target_status: "ready",
      p_expected_status: "draft",
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).not.toBeNull();
    expect(await projectStatus(id)).toBe("draft");
  });
});

describe("RPC: transition_project_status validation + atomicity", () => {
  it("rejects a published target — status unchanged, NO audit row", async () => {
    const id = await createDraftProject("trx-pub");

    const { error } = await service.rpc("transition_project_status", {
      p_project_id: id,
      p_target_status: "published",
      p_expected_status: "draft",
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).not.toBeNull();
    expect(await projectStatus(id)).toBe("draft");
    expect(await activityFor(id)).toHaveLength(0);
  });

  it("rejects a backward transition — status unchanged, NO audit row", async () => {
    const id = await createDraftProject("trx-back");
    const { error: setErr } = await service
      .from("projects")
      .update({ status: "ready" })
      .eq("id", id);
    expect(setErr).toBeNull();

    const { error } = await service.rpc("transition_project_status", {
      p_project_id: id,
      p_target_status: "draft",
      p_expected_status: "ready",
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).not.toBeNull();
    expect(await projectStatus(id)).toBe("ready");
    expect(await activityFor(id)).toHaveLength(0);
  });

  it("rejects a CONFLICT when the expected status no longer matches (concurrent change)", async () => {
    const id = await createDraftProject("trx-conflict");

    // Simulate a concurrent transition that already moved the project.
    const { error: setErr } = await service
      .from("projects")
      .update({ status: "ready" })
      .eq("id", id);
    expect(setErr).toBeNull();

    // The caller still holds the stale expected status ('draft') → conflict.
    const { error } = await service.rpc("transition_project_status", {
      p_project_id: id,
      p_target_status: "in_progress",
      p_expected_status: "draft",
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).not.toBeNull();
    // The stale transition left NO audit row and did not overwrite the row.
    expect(await projectStatus(id)).toBe("ready");
    expect(await activityFor(id)).toHaveLength(0);
  });

  it("returns an error for an unknown project and writes nothing", async () => {
    const { error } = await service.rpc("transition_project_status", {
      p_project_id: "00000000-0000-0000-0000-000000000001",
      p_target_status: "ready",
      p_expected_status: "draft",
      p_actor_user_id: TEST_ACTOR,
    });
    expect(error).not.toBeNull();
  });

  it("requires an explicit actor when there is no authenticated session (service_role)", async () => {
    const id = await createDraftProject("trx-actor");

    const { error } = await service.rpc("transition_project_status", {
      p_project_id: id,
      p_target_status: "ready",
      p_expected_status: "draft",
    });

    expect(error).not.toBeNull();
    expect(await projectStatus(id)).toBe("draft");
    expect(await activityFor(id)).toHaveLength(0);
  });
});