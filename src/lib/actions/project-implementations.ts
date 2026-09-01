"use server";

/**
 * Project implementation metadata — server-side only.
 *
 * SDD: novi-project-brief-collaboration — task 3.4 (Slice 3).
 *
 * Contract (project-workspace spec, "Project Implementation Metadata"):
 * - project_invitation_implementations is an MVP, Astro-neutral entity whose
 *   validated kind is 'astro' or 'novi'.
 * - MAY contain only kind, optional route_ref, optional deployment_ref,
 *   actor_user_id, and timestamps.
 * - It is DESCRIPTIVE metadata: NOT an adapter, handoff, authorization grant,
 *   or publication trigger. Recording it MUST NOT alter event status,
 *   invitation publication, or public routing — there is no publication
 *   behavior here (kind + refs are recorded, nothing is published).
 *
 * Security: every action runs the pre-fetch admin gate (fail closed) BEFORE
 * any data access, then uses the service-role client for RLS bypass.
 */

import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { CreateImplementationSchema } from "@/lib/project-brief/schemas";
import type { ActionResult } from "./events";

// ── Constants ──────────────────────────────────────────────────────────────

const IMPLEMENTATION_KINDS = ["astro", "novi"] as const;
export type ImplementationKind = (typeof IMPLEMENTATION_KINDS)[number];

export interface ProjectImplementationRow {
  id: string;
  project_id: string;
  kind: ImplementationKind;
  route_ref: string | null;
  deployment_ref: string | null;
  actor_user_id: string;
  created_at: string;
}

// ── Schemas ────────────────────────────────────────────────────────────────

// The runtime schema constant (CreateImplementationSchema) lives in
// src/lib/project-brief/schemas.ts — a plain module with no "use server"
// directive — because a server-action module may only export async functions
// (build gate, PRs #67/#68/#69). The z.infer<> type alias below is a type-only
// export and is erased at build time, so it remains here for consumers.

export type CreateImplementationInput = z.infer<typeof CreateImplementationSchema>;

// ── listProjectImplementations ─────────────────────────────────────────────

/**
 * List a project's implementation metadata (newest first). Read-only, gated.
 */
export async function listProjectImplementations(
  projectId: string,
): Promise<ActionResult<ProjectImplementationRow[]>> {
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
    .from("project_invitation_implementations")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (error) {
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  return { success: true, data: (data ?? []) as ProjectImplementationRow[] };
}

// ── createProjectImplementation ────────────────────────────────────────────

/**
 * Record descriptive implementation metadata for a project. The gated admin is
 * the actor — never caller-supplied. No publication behavior: this only stores
 * kind + optional refs; it does not touch event status, invitation publication,
 * or public routing.
 */
export async function createProjectImplementation(
  input: unknown,
): Promise<ActionResult<{ implementation_id: string }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) {
    return { success: false, error: gate.error, code: gate.code };
  }

  const parsed = CreateImplementationSchema.safeParse(input);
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

  const { data: row, error } = await supabase
    .from("project_invitation_implementations")
    .insert({
      project_id: data.projectId,
      kind: data.kind,
      route_ref: data.routeRef ?? null,
      deployment_ref: data.deploymentRef ?? null,
      actor_user_id: gate.data.user_id,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  return { success: true, data: { implementation_id: row.id } };
}

// ── deleteProjectImplementation ────────────────────────────────────────────

/**
 * Delete implementation metadata scoped to a project.
 */
export async function deleteProjectImplementation(
  projectId: string,
  implementationId: string,
): Promise<ActionResult<{ implementation_id: string }>> {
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
    .from("project_invitation_implementations")
    .delete()
    .eq("id", implementationId)
    .eq("project_id", projectId);

  if (error) {
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  return { success: true, data: { implementation_id: implementationId } };
}
