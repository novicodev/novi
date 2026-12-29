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
import { readOrderEvent, readOrderProject } from "@/lib/orders/orderReads";
import type { ActionResult } from "./events";
import { isSigned } from "@/invitations/kit/signature/signature";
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
  /** Null when the runtime documents were not read. */
  hasPublishedRuntime: boolean | null;
  hasRuntimeDraft: boolean;
  runtimeRelease: z.infer<typeof RuntimeReleaseSchema> | null;
  /** `runtime_revision` read with the draft: the revision Diseño previews and publishes (#377). */
  runtimeRevision: number;
  runtimeDraftStale: boolean;
  /** The draft closes with «Hecha con novi»; false when the runtime documents were not read. */
  runtimeDraftSigned: boolean;
  /** Null when the runtime documents were not read. */
  runtimeLifecycle: RuntimeLifecycleState | null;
  /** `runtime_draft_fingerprint`: the saved draft (derived order status, #373). */
  draftFingerprint: string | null;
  /** `runtime_published_fingerprint`: what is currently public. */
  publishedFingerprint: string | null;
  /** `events.type` (boda, xv, …) for the order header (#374). */
  eventType: string | null;
  /** `events.date`, a calendar date (YYYY-MM-DD), for the order header (#374). */
  eventDate: string | null;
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
 * invitation, or brief data (no mirroring). A tab that shows neither the
 * runtime documents nor the brief turns them off and does not read them.
 */
export async function getProjectWorkspace(
  projectId: string,
  { documents = true, brief = true }: { documents?: boolean; brief?: boolean } = {},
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

  const [{ data: project, error: projectError }, { data: event, error: eventError }, briefRead] = await Promise.all([
    readOrderProject(projectId),
    readOrderEvent(projectId, documents),
    brief
      ? supabase
          .from("project_briefs")
          .select("project_id, definition_id, definition_version, revision, title, summary, content, updated_at")
          .eq("project_id", projectId)
          .maybeSingle()
      : { data: null, error: null },
  ]);

  if (projectError) {
    return { success: false, error: projectError.message, code: "DB_ERROR" };
  }
  if (!project) {
    return { success: false, error: "Project not found", code: "NOT_FOUND" };
  }
  if (eventError) {
    return { success: false, error: eventError.message, code: "DB_ERROR" };
  }
  if (briefRead.error) {
    return { success: false, error: briefRead.error.message, code: "DB_ERROR" };
  }
  const briefRow = briefRead.data;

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
            hasRuntimeDraft: event.draft_release != null,
            hasPublishedRuntime: !documents ? null : (() => {
              const parsed = PublishedInvitationDataSchema.safeParse(event.published_runtime);
              return parsed.success && hasRuntimeRelease(parsed.data.release);
            })(),
            runtimeRelease: (() => {
              const parsed = RuntimeReleaseSchema.safeParse(event.draft_release);
              return parsed.success ? parsed.data : null;
            })(),
            runtimeRevision: event.runtime_revision ?? 0,
            runtimeDraftStale: event.runtime_draft_stale ?? true,
            runtimeDraftSigned: isSigned(event.runtime_draft),
            runtimeLifecycle: !documents ? null : resolveRuntimeLifecycleState({
              draft: event.runtime_draft,
              draftFingerprint: event.runtime_draft_fingerprint,
              draftStale: event.runtime_draft_stale ?? true,
              approvedFingerprint: event.runtime_approved_fingerprint,
              publishedFingerprint: event.runtime_published_fingerprint,
              publishedRuntime: event.published_runtime,
              eventStatus: event.status,
            }),
            draftFingerprint: event.runtime_draft_fingerprint ?? null,
            publishedFingerprint: event.runtime_published_fingerprint ?? null,
            eventType: typeof event.type === "string" ? event.type : null,
            eventDate: typeof event.date === "string" ? event.date : null,
          }
        : null,
      brief: briefRow
        ? {
            project_id: briefRow.project_id,
            definition_id: briefRow.definition_id,
            definition_version: briefRow.definition_version,
            revision: briefRow.revision,
            title: briefRow.title,
            summary: briefRow.summary,
            content: briefRow.content,
            updated_at: briefRow.updated_at,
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

// ── Send to review (#374) ──────────────────────────────────────────────────

const SendToReviewSchema = z.object({
  projectId: z.uuid(),
  expectedStatus: z.string(),
});

/**
 * "Enviar a revisión": move a project in diseño (`ready` or `in_progress`)
 * to `review` through the existing atomic RPC, one audited step at a time.
 * The expected status is the one the admin's screen showed, so a second
 * session with stale data hits the RPC's status guard and gets the existing
 * CONFLICT error instead of moving the project from a state it never saw.
 * Forward-only: any other source status is rejected before any write.
 */
export async function sendProjectToReview(
  projectId: string,
  expectedStatus: string,
): Promise<ActionResult<{ project_id: string; status: ProjectStatus }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) {
    return { success: false, error: gate.error, code: gate.code };
  }

  const parsed = SendToReviewSchema.safeParse({ projectId, expectedStatus });
  if (!parsed.success) {
    return { success: false, error: "Proyecto inválido", code: "VALIDATION_ERROR" };
  }

  const steps: Array<[ProjectStatus, ProjectStatus]> =
    expectedStatus === "ready" ? [["ready", "in_progress"], ["in_progress", "review"]]
      : expectedStatus === "in_progress" ? [["in_progress", "review"]]
        : [];
  if (steps.length === 0) {
    return { success: false, error: `No se puede enviar a revisión desde "${expectedStatus}"`, code: "INVALID_TRANSITION" };
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  for (const [from, to] of steps) {
    const { error } = await supabase.rpc("transition_project_status", {
      p_project_id: projectId,
      p_target_status: to,
      p_expected_status: from,
      p_actor_user_id: gate.data.user_id,
    });
    if (error) {
      return error.code === "P0001"
        ? { success: false, error: error.message || "Project status changed concurrently; reload and retry", code: "CONFLICT" }
        : { success: false, error: error.message, code: "DB_ERROR" };
    }
  }

  return { success: true, data: { project_id: projectId, status: "review" } };
}
