"use server";

/**
 * Project workspace actions — server-side only.
 *
 * SDD: novi-project-brief-collaboration — task 2.2 (Slice 2).
 *
 * Contract:
 * - Pre-fetch admin gate: every action authenticates and requires
 *   app_metadata.role = 'admin' BEFORE any data access (fail closed).
 * - Brief create/save (definition validation + revision optimistic
 *   concurrency) live in create-project.ts; the workspace UI imports them
 *   directly from there. This module does NOT re-export them — a "use server"
 *   file may only declare async function exports, so `export ... from` is
 *   rejected by the Next.js build (build gate, PRs #67/#68/#69).
 * - getProjectWorkspace returns an EMPTY brief state for pre-change projects
 *   and NEVER mirrors event/invitation data (no form_answers /
 *   invitation_config / draft_config writes from brief reads).
 * - transitionProjectStatus validates the lifecycle transition server-side
 *   (draft → ready → in_progress → review → approved, no published),
 *   applies it and appends the actor-attributed audit entry ATOMICALLY in one
 *   transactional RPC (audit WARNING-1): status change and activity entry are
 *   all-or-nothing.
 */

import { hasUnpublishedRuntimeChanges } from "@/lib/orders/orderStatus";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { ProjectStatusTransitionSchema } from "@/lib/project-brief/schemas";
import {
  isProjectStatus,
  transitionError,
  type ProjectStatus,
} from "@/lib/project-workspace/lifecycle";
import { resolveWorkspaceIndicators } from "@/lib/project-workspace/indicators";
import type { WorkspaceIndicators } from "@/lib/project-workspace/indicators";
import type { ActionResult } from "./events";
import { PublishedInvitationDataSchema, RuntimeReleaseSchema } from "@/invitations/runtime/schema";
import { hasRuntimeRelease } from "@/invitations/runtime/registry";
import {
  resolveRuntimeLifecycleState,
  type RuntimeLifecycleState,
} from "@/invitations/runtime/lifecycle";

// ── Schemas ────────────────────────────────────────────────────────────────

// The runtime schema constant (ProjectStatusTransitionSchema) lives in
// src/lib/project-brief/schemas.ts — a plain module with no "use server"
// directive — because a server-action module may only export async functions
// (build gate, PRs #67/#68/#69). The z.infer<> type alias below is a type-only
// export and is erased at build time, so it remains here for consumers.

export type ProjectStatusTransitionInput = z.infer<typeof ProjectStatusTransitionSchema>;

// ── Workspace DTO ──────────────────────────────────────────────────────────

export interface ProjectWorkspaceEvent {
  id: string;
  slug: string;
  name: string;
  status: string;
  hasPublishedRuntime: boolean;
  hasRuntimeDraft: boolean;
  /** Published, but the saved draft differs from what is live (#373). */
  hasUnpublishedChanges: boolean;
  runtimeRelease: z.infer<typeof RuntimeReleaseSchema> | null;
  runtimeLifecycle: RuntimeLifecycleState;
}

export interface ProjectWorkspaceBrief {
  project_id: string;
  definition_id: string;
  definition_version: number;
  revision: number;
  title: string | null;
  summary: string | null;
  content: Record<string, unknown>;
  updated_at: string;
}

export interface ProjectWorkspaceDTO {
  project: { id: string; slug: string; status: string };
  /** Null for legacy event-less projects. */
  event: ProjectWorkspaceEvent | null;
  /** Null = empty state (pre-change project with no brief). */
  brief: ProjectWorkspaceBrief | null;
  indicators: WorkspaceIndicators;
}

// ── Workspace read (pre-fetch admin gate, empty state, no mirroring) ────────

/**
 * Read the admin workspace for a project: project, its event, and its brief
 * (null → empty state). Derived indicators show the independent
 * project/event-publication statuses. Read-only — never writes event,
 * invitation, or brief data (no mirroring).
 */
export async function getProjectWorkspace(
  projectId: string,
): Promise<ActionResult<ProjectWorkspaceDTO>> {
  // ── Pre-fetch admin gate ────────────────────────────────────────────────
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

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, slug, status")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError) {
    return { success: false, error: projectError.message, code: "DB_ERROR" };
  }
  if (!project) {
    return { success: false, error: "Project not found", code: "NOT_FOUND" };
  }

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, slug, name, status, runtime_draft, published_runtime, runtime_draft_fingerprint, runtime_draft_stale, runtime_approved_fingerprint, runtime_published_fingerprint")
    .eq("project_id", projectId)
    .maybeSingle();

  if (eventError) {
    return { success: false, error: eventError.message, code: "DB_ERROR" };
  }

  const { data: brief, error: briefError } = await supabase
    .from("project_briefs")
    .select(
      "project_id, definition_id, definition_version, revision, title, summary, content, updated_at",
    )
    .eq("project_id", projectId)
    .maybeSingle();

  if (briefError) {
    return { success: false, error: briefError.message, code: "DB_ERROR" };
  }

  const indicators = resolveWorkspaceIndicators(project.status, event?.status ?? null);

  return {
    success: true,
    data: {
      project: { id: project.id, slug: project.slug, status: project.status },
      event: event
        ? {
            id: event.id,
            slug: event.slug,
            name: event.name,
            status: event.status,
            hasRuntimeDraft: event.runtime_draft !== null,
            hasUnpublishedChanges: hasUnpublishedRuntimeChanges({
              draftFingerprint: event.runtime_draft_fingerprint,
              publishedFingerprint: event.runtime_published_fingerprint,
              draftStale: event.runtime_draft_stale,
            }),
            hasPublishedRuntime: (() => {
              const parsed = PublishedInvitationDataSchema.safeParse(event.published_runtime);
              return parsed.success && hasRuntimeRelease(parsed.data.release);
            })(),
            runtimeRelease: (() => {
              const parsed = RuntimeReleaseSchema.safeParse(
                (event.runtime_draft as { release?: unknown } | null)?.release,
              );
              return parsed.success ? parsed.data : null;
            })(),
            runtimeLifecycle: resolveRuntimeLifecycleState({
              draft: event.runtime_draft,
              draftFingerprint: event.runtime_draft_fingerprint,
              draftStale: event.runtime_draft_stale ?? true,
              approvedFingerprint: event.runtime_approved_fingerprint,
              publishedFingerprint: event.runtime_published_fingerprint,
              publishedRuntime: event.published_runtime,
              eventStatus: event.status,
            }),
          }
        : null,
      brief: brief
        ? {
            project_id: brief.project_id,
            definition_id: brief.definition_id,
            definition_version: brief.definition_version,
            revision: brief.revision,
            title: brief.title,
            summary: brief.summary,
            content: brief.content,
            updated_at: brief.updated_at,
          }
        : null,
      indicators,
    },
  };
}

// ── Status transition (lifecycle validation, actor attribution) ─────────────

/**
 * Advance a project along the validated lifecycle. Reads the current status,
 * validates the transition server-side (forward-adjacent only, no
 * `published`), then applies it via a single atomic RPC that performs the
 * guarded status update AND the actor-attributed activity insert in one
 * transaction — the status can never change without an audit entry.
 */
export async function transitionProjectStatus(
  projectId: string,
  targetStatus: string,
): Promise<ActionResult<{ project_id: string; status: ProjectStatus }>> {
  // ── Admin gate (before any data access) ────────────────────────────────
  const gate = await requireAdminGate();
  if (!gate.authorized) {
    return { success: false, error: gate.error, code: gate.code };
  }

  const parsed = ProjectStatusTransitionSchema.safeParse({ projectId, targetStatus });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0].message,
      code: "VALIDATION_ERROR",
    };
  }

  const target = parsed.data.targetStatus;

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  const { data: project, error: fetchError } = await supabase
    .from("projects")
    .select("id, status")
    .eq("id", projectId)
    .maybeSingle();

  if (fetchError) {
    return { success: false, error: fetchError.message, code: "DB_ERROR" };
  }
  if (!project) {
    return { success: false, error: "Project not found", code: "NOT_FOUND" };
  }

  // Lifecycle validation (server-side; rejects published and backward moves)
  const reason = transitionError(project.status, target);
  if (reason) {
    return { success: false, error: reason, code: "INVALID_TRANSITION" };
  }
  // Narrowing guard: transitionError only returns null when the target is a
  // declared lifecycle status (TS cannot infer that from the message string).
  if (!isProjectStatus(target)) {
    return {
      success: false,
      error: `Invalid project status: ${target}`,
      code: "INVALID_TRANSITION",
    };
  }

  // Atomic RPC: guarded status UPDATE + actor-attributed activity INSERT run in
  // ONE transaction (audit WARNING-1) — the status can never change without an
  // audit entry, and a failed activity write rolls the status change back.
  // The gated admin is the activity actor — never caller-supplied.
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "transition_project_status",
    {
      p_project_id: projectId,
      p_target_status: target,
      p_expected_status: project.status,
      p_actor_user_id: gate.data.user_id,
    },
  );

  if (rpcError) {
    // P0001 = the RPC raised (status guard conflict / invalid transition).
    if (rpcError.code === "P0001") {
      return {
        success: false,
        error: rpcError.message || "Project status changed concurrently; reload and retry",
        code: "CONFLICT",
      };
    }
    return { success: false, error: rpcError.message, code: "DB_ERROR" };
  }

  return {
    success: true,
    data: { project_id: projectId, status: (rpcData?.status ?? target) as ProjectStatus },
  };
}
