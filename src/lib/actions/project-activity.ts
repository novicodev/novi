"use server";

/**
 * Minimal append-only project activity — server-side only.
 *
 * SDD: novi-project-brief-collaboration — task 3.2 (Slice 3).
 *
 * Contract (project-collaboration spec, "Minimal Append-only Activity"):
 * - project_activity is a MINIMAL append-only audit log: project_id,
 *   actor_user_id, event_type, metadata, occurred_at. It is NOT event
 *   sourcing, MUST NOT be the source of truth, and requires no central
 *   sequence.
 * - Clients MUST NOT update or delete entries: this module exposes NO
 *   update/delete actions, and RLS grants only SELECT + INSERT (no
 *   UPDATE/DELETE policies — enforced at the database).
 * - Metadata MUST be bounded and exclude secrets, credentials, and
 *   unnecessary PII (buildActivityMetadata strips forbidden keys and caps
 *   size).
 * - Ordering by occurred_at (descending, newest first); a bounded limit.
 *
 * Security: every action runs the pre-fetch admin gate (fail closed) BEFORE
 * any data access, then uses the service-role client for RLS bypass.
 */

import { createServiceRoleClient } from "@/lib/supabase/server";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { buildActivityMetadata } from "@/lib/project-brief/action-helpers";
import type { ActionResult } from "./events";

// ── Types ──────────────────────────────────────────────────────────────────

export interface ProjectActivityRow {
  id: string;
  project_id: string;
  actor_user_id: string;
  event_type: string;
  metadata: Record<string, unknown>;
  occurred_at: string;
}

const DEFAULT_ACTIVITY_LIMIT = 100;
const MAX_ACTIVITY_LIMIT = 500;

// ── listProjectActivity ────────────────────────────────────────────────────

/**
 * Read a project's activity log, newest first. Append-only — the caller can
 * only read; there is no update/delete action surface (and no RLS policy).
 */
export async function listProjectActivity(
  projectId: string,
  limit: number = DEFAULT_ACTIVITY_LIMIT,
): Promise<ActionResult<ProjectActivityRow[]>> {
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

  const bounded = Math.min(Math.max(1, limit), MAX_ACTIVITY_LIMIT);

  const { data, error } = await supabase
    .from("project_activity")
    .select("*")
    .eq("project_id", projectId)
    .order("occurred_at", { ascending: false })
    .limit(bounded);

  if (error) {
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  return { success: true, data: (data ?? []) as ProjectActivityRow[] };
}

// ── appendProjectActivity ──────────────────────────────────────────────────

/**
 * Append an activity entry. The gated admin is the actor — never
 * caller-supplied. Metadata is bounded (forbidden keys stripped, size cap)
 * via buildActivityMetadata (shared via project-brief/action-helpers.ts).
 */
export async function appendProjectActivity(
  projectId: string,
  eventType: string,
  metadata?: Record<string, unknown>,
): Promise<ActionResult<{ id: string }>> {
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

  let entry;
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
      actor_user_id: gate.data.user_id,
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