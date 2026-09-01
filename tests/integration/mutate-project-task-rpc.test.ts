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
 * RPC `mutate_project_task` — availability, security, ATOMICITY, and the
 * P0001 message mapping (Phase 4 / verify WARNING-2 fix).
 *
 * The Server Actions `createProjectTask`/`updateProjectTask`/`deleteProjectTask`
 * call this RPC so the task write and the actor-attributed `project_activity`
 * INSERT run in ONE transaction: a task can never change without its audit
 * entry, and a concurrently-deleted task fails closed (NOT_FOUND) instead of
 * returning success. Tests:
 *  - service_role executes create/update/delete and writes BOTH rows each time;
 *  - an authenticated ADMIN can execute it directly (grant + RLS pass);
 *  - anon cannot execute it (execute revoked from anon/public);
 *  - a plain authenticated user fails closed (SECURITY INVOKER → admin-only
 *    RLS on project_tasks/project_activity);
 *  - invalid operations/fields/blank title fail WITHOUT a task row and
 *    WITHOUT activity (fail closed, P0001);
 *  - update/delete on a missing task raise 'Task not found' (NOT_FOUND);
 *  - service_role without an explicit actor raises (never anonymous).
 *  - every P0001 message carries the stable substring the action layer maps
 *    via `taskRpcErrorCode` (NOT_FOUND / VALIDATION_ERROR / DB_ERROR).
 *
 * Depends on: migration 20260902000002 (mutate_project_task function +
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

/** Ground-truth task read via the service client. */
async function taskRow(
  id: string,
): Promise<{ id: string; status: string; assignee_user_id: string | null } | null> {
  const { data } = await service
    .from("project_tasks")
    .select("id, status, assignee_user_id")
    .eq("id", id)
    .maybeSingle();
  return (data as { id: string; status: string; assignee_user_id: string | null } | null) ?? null;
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
const ASSIGNEE = "22222222-2222-4222-8222-222222222222";

beforeAll(() => {
  service = serviceClient();
});

describe("RPC: mutate_project_task availability + atomicity", () => {
  it("create writes the task AND its audit row in one transaction", async () => {
    const projectId = await createDraftProject("task-create");

    const { data, error } = await service.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "create",
      p_fields: { title: "Diseñar invitación", description: "Maquetar" },
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).toBeNull();
    expect(data).toMatchObject({ operation: "create" });
    const taskId = (data as { task_id: string }).task_id;
    expect(taskId).toBeTruthy();

    // Both writes committed in the same transaction: the task exists with the
    // RPC-owned default status, and its audit entry was written with the actor.
    const row = await taskRow(taskId);
    expect(row?.status).toBe("pending");
    const activity = await activityFor(projectId);
    expect(activity).toHaveLength(1);
    expect(activity[0]).toMatchObject({
      event_type: "task_created",
      metadata: { task_id: taskId, title: "Diseñar invitación" },
      actor_user_id: TEST_ACTOR,
    });
  });

  it("update applies a status + assignee patch atomically with from/to metadata", async () => {
    const projectId = await createDraftProject("task-update");
    const { data: created } = await service.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "create",
      p_fields: { title: "Tarea" },
      p_actor_user_id: TEST_ACTOR,
    });
    const taskId = (created as { task_id: string }).task_id;

    const { data, error } = await service.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "update",
      p_task_id: taskId,
      p_fields: { status: "done", assignee_user_id: ASSIGNEE },
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).toBeNull();
    expect(data).toMatchObject({ task_id: taskId, operation: "update" });
    const row = await taskRow(taskId);
    expect(row?.status).toBe("done");
    expect(row?.assignee_user_id).toBe(ASSIGNEE);

    const activity = await activityFor(projectId);
    expect(activity).toHaveLength(2);
    expect(activity[1]).toMatchObject({
      event_type: "task_updated",
      metadata: { task_id: taskId, status: "done", assignee_from: null, assignee_to: ASSIGNEE },
      actor_user_id: TEST_ACTOR,
    });
  });

  it("delete removes the task AND appends the audit entry in one transaction", async () => {
    const projectId = await createDraftProject("task-delete");
    const { data: created } = await service.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "create",
      p_fields: { title: "Borrar" },
      p_actor_user_id: TEST_ACTOR,
    });
    const taskId = (created as { task_id: string }).task_id;

    const { data, error } = await service.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "delete",
      p_task_id: taskId,
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).toBeNull();
    expect(data).toMatchObject({ task_id: taskId, operation: "delete" });
    expect(await taskRow(taskId)).toBeNull();

    const activity = await activityFor(projectId);
    expect(activity).toHaveLength(2);
    expect(activity[1]).toMatchObject({
      event_type: "task_deleted",
      metadata: { task_id: taskId },
      actor_user_id: TEST_ACTOR,
    });
  });

  it("an authenticated admin executes create directly (grant + RLS) with the actor falling back to auth.uid()", async () => {
    const projectId = await createDraftProject("task-admin");
    const admin = await adminClient();

    const { data, error } = await admin.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "create",
      p_fields: { title: "Tarea admin" },
    });

    expect(error).toBeNull();
    expect((data as { task_id: string }).task_id).toBeTruthy();
    const activity = await activityFor(projectId);
    expect(activity).toHaveLength(1);
    expect(activity[0]).toMatchObject({ event_type: "task_created" });
    // No explicit actor was passed → auth.uid() of the signed-in admin.
    expect(activity[0]?.actor_user_id).toBeTruthy();
  });
});

describe("RPC: mutate_project_task security", () => {
  it("anon cannot execute the RPC (execute revoked from anon/public)", async () => {
    const projectId = await createDraftProject("task-anon");

    const { error } = await anonClient().rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "create",
      p_fields: { title: "Nope" },
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).not.toBeNull();
    expect(await activityFor(projectId)).toHaveLength(0);
  });

  it("a plain authenticated user fails closed (invoker RLS denies)", async () => {
    const projectId = await createDraftProject("task-plain");
    const plain = await plainUserClient();

    const { error } = await plain.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "create",
      p_fields: { title: "Nope" },
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).not.toBeNull();
    expect(await activityFor(projectId)).toHaveLength(0);
  });
});

describe("RPC: mutate_project_task fail-closed + P0001 message mapping", () => {
  it("rejects an unknown operation — NO task, NO audit row, message maps to VALIDATION_ERROR", async () => {
    const projectId = await createDraftProject("task-op");

    const { error } = await service.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "explode",
      p_fields: { title: "Tarea" },
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).not.toBeNull();
    expect(error?.code).toBe("P0001");
    expect(error?.message).toContain("Invalid task operation");
    expect(await activityFor(projectId)).toHaveLength(0);
  });

  it("rejects a blank title — NO task, NO audit row (VALIDATION_ERROR)", async () => {
    const projectId = await createDraftProject("task-title");

    const { error } = await service.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "create",
      p_fields: { title: "   " },
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).not.toBeNull();
    expect(error?.code).toBe("P0001");
    expect(error?.message).toContain("title is required");
    expect(await activityFor(projectId)).toHaveLength(0);
  });

  it("rejects an unknown patch field on update — task unchanged, NO audit row", async () => {
    const projectId = await createDraftProject("task-field");
    const { data: created } = await service.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "create",
      p_fields: { title: "Tarea" },
      p_actor_user_id: TEST_ACTOR,
    });
    const taskId = (created as { task_id: string }).task_id;

    const { error } = await service.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "update",
      p_task_id: taskId,
      p_fields: { owner_user_id: TEST_ACTOR },
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).not.toBeNull();
    expect(error?.code).toBe("P0001");
    expect(error?.message).toContain("Invalid task field");
    expect((await taskRow(taskId))?.status).toBe("pending");
    expect(await activityFor(projectId)).toHaveLength(1);
  });

  it("update on a missing task fails closed with 'Task not found' (NOT_FOUND) — NO audit row", async () => {
    const projectId = await createDraftProject("task-miss-upd");

    const { error } = await service.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "update",
      p_task_id: "00000000-0000-0000-0000-000000000099",
      p_fields: { status: "done" },
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).not.toBeNull();
    expect(error?.code).toBe("P0001");
    expect(error?.message).toContain("Task not found");
    expect(await activityFor(projectId)).toHaveLength(0);
  });

  it("delete on a missing task fails closed with 'Task not found' (NOT_FOUND) — NO audit row", async () => {
    const projectId = await createDraftProject("task-miss-del");

    const { error } = await service.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "delete",
      p_task_id: "00000000-0000-0000-0000-000000000099",
      p_actor_user_id: TEST_ACTOR,
    });

    expect(error).not.toBeNull();
    expect(error?.code).toBe("P0001");
    expect(error?.message).toContain("Task not found");
    expect(await activityFor(projectId)).toHaveLength(0);
  });

  it("service_role without an explicit actor raises — the audit actor is never anonymous", async () => {
    const projectId = await createDraftProject("task-actor");

    const { error } = await service.rpc("mutate_project_task", {
      p_project_id: projectId,
      p_operation: "create",
      p_fields: { title: "Tarea" },
    });

    expect(error).not.toBeNull();
    expect(error?.code).toBe("P0001");
    expect(error?.message).toContain("p_actor_user_id is required");
    expect(await activityFor(projectId)).toHaveLength(0);
  });
});