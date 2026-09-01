/**
 * Workspace indicators — derived, read-only presentation of the independent
 * project lifecycle and event/invitation publication state.
 *
 * SDD: novi-project-brief-collaboration — task 2.3 (Slice 2).
 *
 * Contract (commercial-hierarchy spec, Requirement: Independent Lifecycle
 * Indicators):
 * - Project status and event/invitation publication are shown and filtered
 *   independently. Project status excludes `published`; the event owns public
 *   state.
 * - Both `approved + unpublished` and `in_progress + published` are VALID
 *   combinations; the indicator makes the divergence explicit without writing
 *   anything (these are derived values, never client-writable fields).
 * - Legacy `published` project rows render as-is (valid=false) and are never
 *   mapped to `approved` or rewritten.
 */

import { isProjectStatus, PROJECT_STATUS_LABELS } from "./lifecycle";

// ── Event publication states (events.status constraint: draft | published) ──

export type EventPublicationStatus = "draft" | "published" | "none";

export interface WorkspaceIndicatorProject {
  status: string;
  /** false for legacy/unknown statuses (e.g. pre-correction `published`). */
  valid: boolean;
  label: string;
}

export interface WorkspaceIndicatorEvent {
  status: EventPublicationStatus;
  label: string;
}

export interface WorkspaceIndicators {
  project: WorkspaceIndicatorProject;
  event: WorkspaceIndicatorEvent;
  /**
   * True when project production-readiness and event publication point in
   * opposite directions (approved + unpublished, or non-approved + published).
   * Both directions are VALID — this flag only surfaces the independence.
   */
  diverged: boolean;
  /** One-line human summary naming both states distinctly. */
  summary: string;
}

const EVENT_LABELS: Record<Exclude<EventPublicationStatus, "none">, string> = {
  draft: "Invitación no publicada",
  published: "Invitación publicada",
};

/**
 * Resolve the derived indicators for a project + its event.
 * Pure and read-only — never writes project or event state.
 */
export function resolveWorkspaceIndicators(
  projectStatus: string,
  eventStatus: string | null,
): WorkspaceIndicators {
  const projectValid = isProjectStatus(projectStatus);
  const project: WorkspaceIndicatorProject = {
    status: projectStatus,
    valid: projectValid,
    label: projectValid ? PROJECT_STATUS_LABELS[projectStatus] : projectStatus,
  };

  const event: WorkspaceIndicatorEvent =
    eventStatus === "draft" || eventStatus === "published"
      ? { status: eventStatus, label: EVENT_LABELS[eventStatus] }
      : { status: "none", label: "Sin evento" };

  // Divergence: project production-readiness vs event public state.
  // A legacy `published` project row counts as released (pre-correction
  // semantics) — with an unpublished event it is genuinely diverged; with a
  // published event it is aligned. It is never mapped to `approved`.
  const projectReleased = projectStatus === "approved" || projectStatus === "published";
  const eventPublished = event.status === "published";
  const diverged = projectReleased !== eventPublished;

  return {
    project,
    event,
    diverged,
    summary: `${project.label} · ${event.label}`,
  };
}

/**
 * One-line banner message for a diverged workspace (or null when aligned).
 * Branches on the EVENT publication status, never on the project status alone:
 * a legacy `published` project row with an unpublished event must not claim
 * the invitation is published (verify WARNING-3).
 */
export function divergedBannerMessage(indicators: WorkspaceIndicators): string | null {
  if (!indicators.diverged) return null;
  if (indicators.event.status === "published") {
    return "Invitación publicada sin aprobación del proyecto";
  }
  if (indicators.project.status === "published") {
    // Legacy pre-correction row: released project, invitation still not public.
    return "Proyecto publicado pero la invitación aún no está publicada";
  }
  return "Aprobado pero la invitación aún no está publicada";
}