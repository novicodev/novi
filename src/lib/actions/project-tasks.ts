"use server";

/**
 * Lightweight admin-only project tasks — server-side only.
 *
 * SDD: novi-project-brief-collaboration — task 3.1 (Slice 3).
 *
 * Contract (project-collaboration spec, "Lightweight Tasks"):
 * - Tasks belong to a project and carry bounded title/description, status,
 *   timestamps, and OPTIONAL assignee_user_id.
 * - Assignee is INFORMATIONAL in the MVP: it may be reassigned and MUST NOT
 *   grant authorization. Deleted/unavailable users render as unassigned (the
 *   UI drops the id when the user cannot be resolved) without deleting task
 *   history.
 * - Every task change appends an actor-attributed, bounded activity entry
 *   (append-only audit log). No project memberships / RBAC.
 *
 * Security: every action runs the pre-fetch admin gate (fail closed) BEFORE
 * any data access, and uses the service-role client for RLS bypass.
 */

import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { buildActivityMetadata } from "@/lib/project-brief/action-helpers";
import type { ActionResult } from "./events";

// ── Constants ──────────────────────────────────────────────────────────────

const TASK_TITLE_MAX = 200;
const TASK_DESCRIPTION_MAX = 2000;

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

export const CreateProjectTaskSchema = z.object({
  projectId: z.uuid("Invalid project ID"),
  title: z.string().min(1, "Title is required").max(TASK_TITLE_MAX),
  description: z
    .string()
    .max(TASK_DESCRIPTION_MAX, "Description is too long")
    .optional()
    .nullable(),
  assigneeUserId: z.uuid("Invalid assignee ID").optional().nullable(),
});

export type CreateProjectTaskInput = z.infer<typeof CreateProjectTaskSchema>;

export const UpdateProjectTaskSchema = z
  .object({
    title: z.string().min(1, "Title is required").max(TASK_TITLE_MAX).optional(),
    description: z
      .string()
      .max(TASK_DESCRIPTION_MAX, "Description is too long")
      .optional()
      .nullable(),
    status: z.enum(TASK_STATUSES, { message: "Invalid task status" }).optional(),
    assigneeUserId: z.uuid("Invalid assignee ID").optional().nullable(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update" });

export type UpdateProjectTaskInput = z.infer<typeof UpdateProjectTaskSchema>;

// ── Helpers ────────────────────────────────────────────────────────────────

/**
 * Append a bounded activity entry. The gated admin is the actor — never
 * caller-supplied. Bounded metadata (forbidden keys stripped, size cap) comes
 * from buildActivityMetadata (shared via project-brief/action-helpers.ts).
 */
async function appendTaskActivity(
  supabase: ReturnType<typeof createServiceRoleClient>,
  projectId: string,
  actorUserId: string,
  eventType: string,
  metadata?: Record<string, unknown>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  let entry;
  try {
    entry = buildActivityMetadata(eventType, metadata);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid metadata" };
  }
  const { error } = await supabase
    .from("project_activity")
    .insert({
      project_id: projectId,
      actor_user_id: actorUserId,
      event_type: entry.event_type,
      metadata: entry.metadata,
      occurred_at: entry.occurred_at,
    });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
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
 * Create a task for a project and append a task_created activity entry.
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

  const { data: task, error: insertError } = await supabase
    .from("project_tasks")
    .insert({
      project_id: data.projectId,
      title: data.title,
      description: data.description ?? null,
      status: "pending",
      assignee_user_id: data.assigneeUserId ?? null,
    })
    .select("id, title")
    .single();

  if (insertError) {
    return { success: false, error: insertError.message, code: "DB_ERROR" };
  }

  const activity = await appendTaskActivity(
    supabase,
    data.projectId,
    gate.data.user_id,
    "task_created",
    { task_id: task.id, title: task.title },
  );
  if (!activity.ok) {
    return { success: false, error: activity.error, code: "DB_ERROR" };
  }

  return { success: true, data: { task_id: task.id } };
}

// ── updateProjectTask ──────────────────────────────────────────────────────

/**
 * Update a task (title/description/status/assignee). Assignee reassignment is
 * informational; a change records from/to in the activity entry. Setting
 * assigneeUserId to null unassigns (renders unassigned) without deleting
 * history.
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

  // Read the current task to detect existence and record assignee changes.
  const { data: current, error: fetchError } = await supabase
    .from("project_tasks")
    .select("id, assignee_user_id")
    .eq("id", taskId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (fetchError) {
    return { success: false, error: fetchError.message, code: "DB_ERROR" };
  }
  if (!current) {
    return { success: false, error: "Task not found", code: "NOT_FOUND" };
  }

  const patch: Record<string, unknown> = {};
  if (data.title !== undefined) patch.title = data.title;
  if (data.description !== undefined) patch.description = data.description;
  if (data.status !== undefined) patch.status = data.status;
  if (data.assigneeUserId !== undefined) patch.assignee_user_id = data.assigneeUserId;

  const { error: updateError } = await supabase
    .from("project_tasks")
    .update(patch)
    .eq("id", taskId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: updateError.message, code: "DB_ERROR" };
  }

  const metadata: Record<string, unknown> = { task_id: taskId };
  if (data.status !== undefined) metadata.status = data.status;
  if (data.assigneeUserId !== undefined) {
    metadata.assignee_from = current.assignee_user_id;
    metadata.assignee_to = data.assigneeUserId;
  }

  const activity = await appendTaskActivity(
    supabase,
    projectId,
    gate.data.user_id,
    "task_updated",
    metadata,
  );
  if (!activity.ok) {
    return { success: false, error: activity.error, code: "DB_ERROR" };
  }

  return { success: true, data: { task_id: taskId } };
}

// ── deleteProjectTask ──────────────────────────────────────────────────────

/**
 * Delete a task and append a task_deleted activity entry.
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

  const { error } = await supabase
    .from("project_tasks")
    .delete()
    .eq("id", taskId)
    .eq("project_id", projectId);

  if (error) {
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  const activity = await appendTaskActivity(
    supabase,
    projectId,
    gate.data.user_id,
    "task_deleted",
    { task_id: taskId },
  );
  if (!activity.ok) {
    return { success: false, error: activity.error, code: "DB_ERROR" };
  }

  return { success: true, data: { task_id: taskId } };
}
