"use server";

/**
 * Project brief creation and update actions — server-side only.
 *
 * Slice 1R Recovery:
 * - Atomic optimistic concurrency (affected-row verification)
 * - Atomic create: Project + Event(form_answers) + ProjectBrief + Activity
 * - Server-side admin authorization gate on every action
 * - Read stored definition_id/definition_version (not hardcoded)
 * - Bounded activity metadata (forbidden keys, size limit)
 * - Project asset path containment validation
 *
 * The pure synchronous helpers (validateBriefForCreate, validateBriefForUpdate,
 * buildActivityMetadata, validateAssetPath and their constants) live in
 * src/lib/project-brief/action-helpers.ts — NOT here — because a "use server"
 * file may only export async functions (build gate, PRs #67/#68/#69).
 *
 * The actual DB operations use the Supabase service-role client for RLS bypass,
 * consistent with the existing createProjectDraft pattern.
 */

import { z } from "zod";
import { createClient, createServiceRoleClient } from "@/lib/supabase/server";
import { hasAdminAccess } from "@/lib/auth/authorization";
import { buildActivityMetadata, type ActivityEntry } from "@/lib/project-brief/action-helpers";
import {
  resolveDefinition,
  validateBriefSave,
  isRevisionConflict,
} from "@/lib/project-brief/definition";
import type { ActionResult } from "./events";

// ── Admin authorization gate ───────────────────────────────────────────────

/**
 * Result of the admin gate. Discriminated union on `authorized` so callers
 * can narrow to the failure branch and safely read `error`/`code` (fail
 * closed). The success branch carries the authenticated admin's user id,
 * which is the actor for audit entries created by the caller.
 */
export type AdminGateResult =
  | { success: true; authorized: true; data: { user_id: string } }
  | { success: false; authorized: false; error: string; code: string };

/**
 * Verify the requesting user has admin role via app_metadata.
 * Must run BEFORE any data access — fail closed.
 */
async function requireAdminGate(): Promise<AdminGateResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user || !hasAdminAccess(data.user)) {
      return {
        success: false,
        error: "Admin authorization required",
        code: "UNAUTHORIZED",
        authorized: false,
      };
    }
    return {
      success: true,
      data: { user_id: data.user.id },
      authorized: true,
    };
  } catch {
    return {
      success: false,
      error: "Authentication required",
      code: "UNAUTHORIZED",
      authorized: false,
    };
  }
}

// ── Schemas ────────────────────────────────────────────────────────────────

export const CreateBriefSchema = z.object({
  projectId: z.uuid("Invalid project ID"),
  definitionId: z.string().min(1, "Definition ID is required"),
  definitionVersion: z.number().int().positive("Definition version must be positive"),
  title: z.string().min(1, "Title is required").max(200),
  summary: z.string().min(1, "Summary is required").max(2000),
  content: z.record(z.string(), z.unknown()).default({}),
});

export type BriefCreateInput = z.infer<typeof CreateBriefSchema>;

export const BriefUpdatePayloadSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  summary: z.string().min(1, "Summary is required").max(2000),
  content: z.record(z.string(), z.unknown()).default({}),
  expectedRevision: z.number().int().nonnegative("Revision must be non-negative"),
});

export type BriefUpdatePayload = z.infer<typeof BriefUpdatePayloadSchema>;

/** Schema for atomic project+brief creation. */
export const CreateProjectWithBriefSchema = z.object({
  customerId: z.string().min(1, "Customer ID is required"),
  orderId: z.string().min(1, "Order ID is required"),
  packageId: z.string().min(1, "Package ID is required"),
  templateId: z.string().min(1, "Template ID is required"),
  slug: z.string().min(1, "Slug is required").max(200),
  formAnswers: z.record(z.string(), z.unknown()).default({}),
  briefTitle: z.string().min(1, "Brief title is required").max(200),
  briefSummary: z.string().min(1, "Brief summary is required").max(2000),
  briefContent: z.record(z.string(), z.unknown()).default({}),
});

export type CreateProjectWithBriefInput = z.infer<typeof CreateProjectWithBriefSchema>;

// ── Brief create action ────────────────────────────────────────────────────

/**
 * Create a project brief. Uses the service-role client for RLS bypass
 * (same pattern as createProjectDraft). The brief is the canonical
 * project-level brief — it does NOT write form_answers, invitation_config,
 * draft_config, or published snapshots.
 */
export async function createProjectBrief(
  input: unknown,
): Promise<ActionResult<{ project_id: string; revision: number }>> {
  // ── Admin gate (before any data access) ────────────────────────────────
  const gate = await requireAdminGate();
  if (!gate.authorized) {
    return { success: false, error: gate.error, code: gate.code };
  }

  const parsed = CreateBriefSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0].message,
      code: "VALIDATION_ERROR",
    };
  }

  const data = parsed.data;

  // Resolve and validate the definition
  const def = resolveDefinition(data.definitionId, data.definitionVersion);
  if (!def) {
    return {
      success: false,
      error: "Unknown or unavailable brief definition",
      code: "INVALID_DEFINITION",
    };
  }

  // Validate content against definition
  const content = { title: data.title, summary: data.summary, ...data.content };
  const validation = validateBriefSave(content, def);
  if (!validation.valid) {
    return {
      success: false,
      error: validation.errors.map((e) => `${e.path}: ${e.message}`).join(", "),
      code: "VALIDATION_ERROR",
    };
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  // Insert the brief (one row per project — PK = project_id)
  const { error } = await supabase
    .from("project_briefs")
    .insert({
      project_id: data.projectId,
      definition_id: data.definitionId,
      definition_version: data.definitionVersion,
      revision: 0,
      title: data.title,
      summary: data.summary,
      content: data.content,
    });

  if (error) {
    // 23505 = unique_violation — brief already exists for this project
    if (error.code === "23505") {
      return {
        success: false,
        error: "A brief already exists for this project",
        code: "BRIEF_EXISTS",
      };
    }
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  return { success: true, data: { project_id: data.projectId, revision: 0 } };
}

// ── Brief update action (atomic concurrency) ───────────────────────────────

/**
 * Update a project brief with atomic optimistic concurrency.
 * Reads the stored definition_id/definition_version, then performs an atomic
 * conditional update (WHERE revision = expected) and verifies exactly 1 row
 * was affected. No read-then-update race window.
 */
export async function updateProjectBrief(
  projectId: string,
  payload: unknown,
): Promise<ActionResult<{ project_id: string; revision: number }>> {
  // ── Admin gate (before any data access) ────────────────────────────────
  const gate = await requireAdminGate();
  if (!gate.authorized) {
    return { success: false, error: gate.error, code: gate.code };
  }

  const parsed = BriefUpdatePayloadSchema.safeParse(payload);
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

  // Read current row: revision + definition identity (not hardcoded)
  const { data: current, error: fetchError } = await supabase
    .from("project_briefs")
    .select("revision, definition_id, definition_version")
    .eq("project_id", projectId)
    .maybeSingle();

  if (fetchError) {
    return { success: false, error: fetchError.message, code: "DB_ERROR" };
  }

  if (!current) {
    return {
      success: false,
      error: "Brief not found for this project",
      code: "NOT_FOUND",
    };
  }

  // Optimistic concurrency check (client-submitted revision vs DB)
  if (isRevisionConflict(data.expectedRevision, current.revision)) {
    return {
      success: false,
      error: `Revision conflict: expected ${data.expectedRevision}, got ${current.revision}`,
      code: "REVISION_CONFLICT",
    };
  }

  // Validate content against the STORED definition (not hardcoded)
  const def = resolveDefinition(current.definition_id, current.definition_version);
  if (!def) {
    return {
      success: false,
      error: "Brief definition unavailable",
      code: "INVALID_DEFINITION",
    };
  }

  const content = { title: data.title, summary: data.summary, ...data.content };
  const validation = validateBriefSave(content, def);
  if (!validation.valid) {
    return {
      success: false,
      error: validation.errors.map((e) => `${e.path}: ${e.message}`).join(", "),
      code: "VALIDATION_ERROR",
    };
  }

  // Atomic conditional update with affected-row verification
  const nextRevision = current.revision + 1;
  const { data: updateData, error: updateError } = await supabase
    .from("project_briefs")
    .update({
      title: data.title,
      summary: data.summary,
      content: data.content,
      revision: nextRevision,
    })
    .eq("project_id", projectId)
    .eq("revision", current.revision) // WHERE revision = expected (atomic guard)
    .select("project_id");

  if (updateError) {
    return { success: false, error: updateError.message, code: "DB_ERROR" };
  }

  // Verify exactly 1 row was affected — 0 means concurrent modification
  if (!updateData || updateData.length === 0) {
    return {
      success: false,
      error: `Revision conflict: expected ${data.expectedRevision}, row was modified concurrently`,
      code: "REVISION_CONFLICT",
    };
  }

  return { success: true, data: { project_id: projectId, revision: nextRevision } };
}

// ── Atomic create: Project + Event + Brief + Activity ──────────────────────

/**
 * Create a project with its event, initial brief, and creation activity
 * in a single atomic RPC transaction. Preserves legacy createProjectDraft
 * behavior for event-only creation.
 */
export async function createProjectWithBrief(
  input: unknown,
): Promise<ActionResult<{ projectId: string }>> {
  // ── Admin gate ─────────────────────────────────────────────────────────
  const gate = await requireAdminGate();
  if (!gate.authorized) {
    return { success: false, error: gate.error, code: gate.code };
  }

  const parsed = CreateProjectWithBriefSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0].message,
      code: "VALIDATION_ERROR",
    };
  }

  const data = parsed.data;

  // Validate brief content against V1 definition
  const def = resolveDefinition("brief-v1", 1);
  if (!def) {
    return {
      success: false,
      error: "Brief definition unavailable",
      code: "INVALID_DEFINITION",
    };
  }

  const briefContent = { title: data.briefTitle, summary: data.briefSummary, ...data.briefContent };
  const validation = validateBriefSave(briefContent, def);
  if (!validation.valid) {
    return {
      success: false,
      error: validation.errors.map((e) => `${e.path}: ${e.message}`).join(", "),
      code: "VALIDATION_ERROR",
    };
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  // Atomic RPC: creates Project + Event(form_answers) + ProjectBrief + Activity
  // The gated admin is the activity actor — never anonymous.
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "create_project_with_brief",
    {
      p_customer_id: data.customerId,
      p_order_id: data.orderId,
      p_package_id: data.packageId,
      p_template_id: data.templateId,
      p_slug: data.slug,
      p_form_answers: data.formAnswers,
      p_brief_title: data.briefTitle,
      p_brief_summary: data.briefSummary,
      p_brief_content: data.briefContent,
      p_definition_id: "brief-v1",
      p_definition_version: 1,
      p_actor_user_id: gate.data.user_id,
    },
  );

  if (rpcError) {
    // 23505 = unique_violation — project slug or brief already exists
    if (rpcError.code === "23505") {
      return {
        success: false,
        error: "A project with this slug or brief already exists",
        code: "PROJECT_EXISTS",
      };
    }
    return { success: false, error: rpcError.message, code: "DB_ERROR" };
  }

  return { success: true, data: { projectId: rpcData?.project_id } };
}

// ── Activity append action ─────────────────────────────────────────────────

/**
 * Append an activity entry. Append-only — no update/delete policies exist.
 * Bounded metadata: strips forbidden keys and enforces size limits.
 */
export async function appendActivity(
  projectId: string,
  actorUserId: string,
  eventType: string,
  metadata?: Record<string, unknown>,
): Promise<ActionResult<{ id: string }>> {
  // ── Admin gate ─────────────────────────────────────────────────────────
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

  let entry: ActivityEntry;
  try {
    entry = buildActivityMetadata(eventType, metadata);
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Invalid metadata",
      code: "VALIDATION_ERROR",
    };
  }

  const { data, error } = await supabase
    .from("project_activity")
    .insert({
      project_id: projectId,
      actor_user_id: actorUserId,
      event_type: entry.event_type,
      metadata: entry.metadata,
      occurred_at: entry.occurred_at,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  return { success: true, data: { id: data.id } };
}
