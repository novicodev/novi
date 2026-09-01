/**
 * Project workspace lifecycle — the project state machine.
 *
 * SDD: novi-project-brief-collaboration — task 2.1 (Slice 2).
 *
 * Contract (project-workspace spec, Requirement: Independent Project Lifecycle):
 * - `projects.status` is one of draft → ready → in_progress → review → approved.
 * - `published` is NOT a project state — event/invitation publication owns
 *   public state and is never coupled to project approval.
 * - Transitions are server-validated, forward-adjacent only, and
 *   actor-attributed (every status change produces an audit entry).
 * - Legacy rows that still carry a `published` status (pre-correction data)
 *   are not writable through this machine and are reported as invalid sources
 *   so the action layer fails closed without rewriting them.
 */

// ── States ─────────────────────────────────────────────────────────────────

export const PROJECT_STATUSES = [
  "draft",
  "ready",
  "in_progress",
  "review",
  "approved",
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** Forward-adjacent transitions only — no skipping, no backward moves. */
export const PROJECT_TRANSITIONS: Record<ProjectStatus, readonly ProjectStatus[]> = {
  draft: ["ready"],
  ready: ["in_progress"],
  in_progress: ["review"],
  review: ["approved"],
  approved: [],
};

/** Human-readable labels for the admin UI. */
export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: "Borrador",
  ready: "Listo",
  in_progress: "En progreso",
  review: "En revisión",
  approved: "Aprobado",
};

// ── Guards ─────────────────────────────────────────────────────────────────

/** True when `value` is one of the five lifecycle states. Rejects `published`. */
export function isProjectStatus(value: string): value is ProjectStatus {
  return (PROJECT_STATUSES as readonly string[]).includes(value);
}

/**
 * True when moving from → to is a valid forward-adjacent transition.
 * Invalid sources (unknown or legacy `published`) always return false —
 * fail closed.
 */
export function canTransition(from: string, to: string): boolean {
  if (!isProjectStatus(from) || !isProjectStatus(to)) return false;
  return PROJECT_TRANSITIONS[from].includes(to);
}

/** The valid next states for a status (empty for terminal/unknown states). */
export function validTargets(status: string): ProjectStatus[] {
  if (!isProjectStatus(status)) return [];
  return [...PROJECT_TRANSITIONS[status]];
}

/**
 * Human-readable reason a transition is rejected, or null when it is valid.
 * Used by the action layer to return field-level errors.
 */
export function transitionError(from: string, to: string): string | null {
  if (to === "published") {
    return "published is not a project state — publication belongs to the event/invitation";
  }
  if (!isProjectStatus(from)) {
    return `Estado de proyecto inválido: ${from}`;
  }
  if (!isProjectStatus(to)) {
    return `Estado de proyecto inválido: ${to}`;
  }
  if (!canTransition(from, to)) {
    return `No se puede pasar de "${from}" a "${to}"`;
  }
  return null;
}

// ── Actor-attributed audit entry ───────────────────────────────────────────

export interface TransitionActivityEntry {
  event_type: "project_status_changed";
  actor_user_id: string;
  metadata: { from: string; to: string };
  occurred_at: string;
}

/**
 * Build the append-only activity entry for a status change. Throws on an
 * invalid transition so a bogus move can never be logged (fail closed).
 */
export function buildTransitionActivity(
  from: string,
  to: string,
  actorUserId: string,
): TransitionActivityEntry {
  const error = transitionError(from, to);
  if (error) throw new Error(`Invalid project status transition: ${error}`);
  return {
    event_type: "project_status_changed",
    actor_user_id: actorUserId,
    metadata: { from, to },
    occurred_at: new Date().toISOString(),
  };
}