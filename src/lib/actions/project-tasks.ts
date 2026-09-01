"use server";

/**
 * Lightweight admin-only project tasks — server-side only.
 *
 * SDD: novi-project-brief-collaboration — task 3.1 (Slice 3) + Phase 4
 * atomicity fix (WARNING-2).
 *
 * Contract (project-collaboration spec, "Lightweight Tasks"):
 * - Tasks belong to a project and carry bounded title/description, status,
 *   timestamps, and OPTIONAL assignee_user_id.
 * - Assignee is INFORMATIONAL in the MVP: it may be reassigned and MUST NOT
 *   grant authorization. The MVP has NO user catalog (auth.users is not
 *   exposed to the API), so the UI cannot resolve display names or detect
 *   deleted users: it renders "Sin asignar" for a null assignee and a stable
 *   short identifier for a set one (deleted-user resolution is documented as
 *   a future user-catalog requirement in ADR-0009). Task history is never
 *   deleted.
 * - Every task change appends an actor-attributed, bounded activity entry
 *   (append-only audit log). No project memberships / RBAC.
 *
 * Phase 4 atomicity (verify WARNING-2): every task write + its activity
 * insert run in ONE transaction through the `mutate_project_task` RPC (the
 * same pattern as `transition_project_status`): a task can never change
 * without its audit entry, and a concurrently-deleted task fails closed with
 * NOT_FOUND instead of returning success. The action layer is a thin
 * gate → validate → RPC → map wrapper; error mapping is the pure helper
 * `taskRpcErrorCode` (shared via project-brief/action-helpers.ts).
 *
 * Security: every action runs the pre-fetch admin gate (fail closed) BEFORE
 * any data access, and uses the service-role client for RLS bypass.
 */

import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { taskRpcErrorCode } from "@/lib/project-brief/action-helpers";
import { CreateProjectTaskSchema, UpdateProjectTaskSchema } from "@/lib/project-brief/schemas";
import type { ActionResult } from "./events";

// ── Constants ──────────────────────────────────────────────────────────────

const TASK_STATUSES = ["pending", "in_progress", "done", "cancelled"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export interface ProjectTaskRow {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  assignee_user_id: string | null;
  created_at: string;
  updated_at: string;
}

// ── Schemas ────────────────────────────────────────────────────────────────

// The runtime schema constants (CreateProjectTaskSchema, UpdateProjectTaskSchema)
// live in src/lib/project-brief/schemas.ts — a plain module with no "use server"
// directive — because a server-action module may only export async functions
// (build gate, PRs #67/#68/#69). The z.infer<> type aliases below are type-only
// exports and are erased at build time, so they remain here for consumers.

export type CreateProjectTaskInput = z.infer<typeof CreateProjectTaskSchema>;

export type UpdateProjectTaskInput = z.infer<typeof UpdateProjectTaskSchema>;

// ── Shared RPC plumbing ────────────────────────────────────────────────────

/** Shape of the atomic mutate_project_task RPC result. */
interface MutateTaskRpcResult {
  task_id: string;
  operation: string;
}

/**
 * Call mutate_project_task with the gated admin as the actor. The RPC runs
 * the task write AND the append-only activity insert in one transaction.
 */
async function mutateTask(
  supabase: ReturnType<typeof createServiceRoleClient>,
  params: {
    projectId: string;
    operation: "create" | "update" | "delete";
    taskId?: string;
    fields?: Record<string, unknown>;
  },
  actorUserId: string,
): Promise<ActionResult<{ task_id: string }>> {
  const { data, error } = await supabase.rpc("mutate_project_task", {
    p_project_id: params.projectId,
    p_operation: params.operation,
    p_task_id: params.taskId ?? null,
    p_fields: params.fields ?? {},
    p_actor_user_id: actorUserId,
  });

  if (error) {
    return {
      success: false,
      error: error.message,
      code: taskRpcErrorCode(error.message),
    };
  }
  return {
    success: true,
    data: { task_id: (data as MutateTaskRpcResult | null)?.task_id ?? params.taskId ?? "" },
  };
}

// ── listProjectTasks ───────────────────────────────────────────────────────

/**
 * List a project's tasks in creation order. Read-only, gated.
 */
export async function listProjectTasks(
  projectId: string,
): Promise<ActionResult<ProjectTaskRow[]>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) {
    return { success: false, error: gate.error, code: gate.code };
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  const { data, error } = await supabase
    .from("project_tasks")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: true });

  if (error) {
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  return { success: true, data: (data ?? []) as ProjectTaskRow[] };
}

// ── createProjectTask ──────────────────────────────────────────────────────

/**
 * Create a task for a project. The task INSERT and the task_created activity
 * entry run atomically in the mutate_project_task RPC — never a task without
 * its audit entry.
 */
export async function createProjectTask(
  input: unknown,
): Promise<ActionResult<{ task_id: string }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) {
    return { success: false, error: gate.error, code: gate.code };
  }

  const parsed = CreateProjectTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0].message,
      code: "VALIDATION_ERROR",
    };
  }
  const data = parsed.data;

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  return mutateTask(
    supabase,
    {
      projectId: data.projectId,
      operation: "create",
      fields: {
        title: data.title,
        description: data.description ?? null,
        assignee_user_id: data.assigneeUserId ?? null,
      },
    },
    gate.data.user_id,
  );
}

// ── updateProjectTask ──────────────────────────────────────────────────────

/**
 * Update a task (title/description/status/assignee) atomically. Assignee
 * reassignment is informational; the RPC records from/to in the activity
 * entry. Setting assigneeUserId to null unassigns (renders unassigned)
 * without deleting history. A concurrently-deleted task fails closed
 * (NOT_FOUND) instead of returning success.
 */
export async function updateProjectTask(
  projectId: string,
  taskId: string,
  input: unknown,
): Promise<ActionResult<{ task_id: string }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) {
    return { success: false, error: gate.error, code: gate.code };
  }

  const parsed = UpdateProjectTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0].message,
      code: "VALIDATION_ERROR",
    };
  }
  const data = parsed.data;

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  const fields: Record<string, unknown> = {};
  if (data.title !== undefined) fields.title = data.title;
  if (data.description !== undefined) fields.description = data.description;
  if (data.status !== undefined) fields.status = data.status;
  if (data.assigneeUserId !== undefined) fields.assignee_user_id = data.assigneeUserId;

  return mutateTask(
    supabase,
    { projectId, operation: "update", taskId, fields },
    gate.data.user_id,
  );
}

// ── deleteProjectTask ──────────────────────────────────────────────────────

/**
 * Delete a task atomically (task DELETE + task_deleted activity entry in one
 * transaction). A concurrently-deleted task fails closed (NOT_FOUND).
 */
export async function deleteProjectTask(
  projectId: string,
  taskId: string,
): Promise<ActionResult<{ task_id: string }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) {
    return { success: false, error: gate.error, code: gate.code };
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  return mutateTask(supabase, { projectId, operation: "delete", taskId }, gate.data.user_id);
}