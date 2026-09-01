import { describe, it, expect } from "vitest";
import { resolveWorkspaceIndicators } from "./indicators";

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