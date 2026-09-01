import { describe, it, expect } from "vitest";
import { resolveWorkspaceIndicators, divergedBannerMessage } from "./indicators";

// ── Independent project/event-publication indicators ───────────────────────

describe("resolveWorkspaceIndicators", () => {
  it("shows draft project + draft event as aligned, not diverged", () => {
    const r = resolveWorkspaceIndicators("draft", "draft");
    expect(r.project).toEqual({ status: "draft", valid: true, label: "Borrador" });
    expect(r.event).toEqual({ status: "draft", label: "Invitación no publicada" });
    expect(r.diverged).toBe(false);
  });

  it("shows approved + unpublished as a VALID diverged combination (approval does not publish)", () => {
    const r = resolveWorkspaceIndicators("approved", "draft");
    expect(r.project.status).toBe("approved");
    expect(r.event.status).toBe("draft");
    expect(r.diverged).toBe(true);
    // The summary names both states distinctly — independence is visible.
    expect(r.summary).toContain("Aprobado");
    expect(r.summary).toContain("no publicada");
  });

  it("shows in_progress + published as a VALID diverged combination (publication does not approve)", () => {
    const r = resolveWorkspaceIndicators("in_progress", "published");
    expect(r.diverged).toBe(true);
    expect(r.summary).toContain("En progreso");
    expect(r.summary).toContain("publicada");
  });

  it("shows approved + published as aligned", () => {
    expect(resolveWorkspaceIndicators("approved", "published").diverged).toBe(false);
  });

  it("labels every lifecycle state", () => {
    expect(resolveWorkspaceIndicators("ready", "draft").project.label).toBe("Listo");
    expect(resolveWorkspaceIndicators("in_progress", "draft").project.label).toBe("En progreso");
    expect(resolveWorkspaceIndicators("review", "draft").project.label).toBe("En revisión");
  });

  it("handles a project with no event (legacy event-less project) as event none", () => {
    const r = resolveWorkspaceIndicators("draft", null);
    expect(r.event).toEqual({ status: "none", label: "Sin evento" });
    expect(r.diverged).toBe(false);
  });

  it("surfaces a legacy published project row without rewriting or approving it", () => {
    // Pre-correction rows may still carry status='published'; the indicator
    // shows them as-is (valid=false) instead of crashing or mapping to approved.
    const r = resolveWorkspaceIndicators("published", "published");
    expect(r.project.status).toBe("published");
    expect(r.project.valid).toBe(false);
    expect(r.project.label).toBe("published");
    // Same-direction legacy row: not diverged.
    expect(r.diverged).toBe(false);
  });

  it("flags a legacy published project with an unpublished event as diverged", () => {
    const r = resolveWorkspaceIndicators("published", "draft");
    expect(r.project.valid).toBe(false);
    expect(r.diverged).toBe(true);
  });
});

// ── Diverged banner message (WARNING-3) ────────────────────────────────────
// The workspace banner must branch on the EVENT publication status, not the
// project status: a legacy `published` project with an unpublished event must
// never claim the invitation is published.

describe("divergedBannerMessage", () => {
  it("returns the approved-but-unpublished message for approved + unpublished", () => {
    const r = resolveWorkspaceIndicators("approved", "draft");
    expect(divergedBannerMessage(r)).toBe(
      "Aprobado pero la invitación aún no está publicada",
    );
  });

  it("returns the published-without-approval message when the event IS published", () => {
    const r = resolveWorkspaceIndicators("in_progress", "published");
    expect(divergedBannerMessage(r)).toBe(
      "Invitación publicada sin aprobación del proyecto",
    );
  });

  it("never claims the invitation is published for a legacy published project with an unpublished event", () => {
    // Regression (verify WARNING-3): the old inline condition branched on
    // `project.status === "approved"`, so status 'published' + draft event fell
    // into the "Invitación publicada..." branch — a false claim. The message
    // must branch on the event's actual publication status.
    const r = resolveWorkspaceIndicators("published", "draft");
    expect(r.diverged).toBe(true);
    const message = divergedBannerMessage(r);
    expect(message).not.toBeNull();
    expect(message!).toContain("no está publicada");
    expect(message!).not.toContain("Invitación publicada");
  });

  it("returns null when the project and event are aligned", () => {
    const r = resolveWorkspaceIndicators("draft", "draft");
    expect(divergedBannerMessage(r)).toBeNull();
  });
});