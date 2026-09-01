import { describe, it, expect } from "vitest";
import {
  PROJECT_STATUSES,
  PROJECT_TRANSITIONS,
  isProjectStatus,
  canTransition,
  validTargets,
  transitionError,
  buildTransitionActivity,
  type ProjectStatus,
} from "./lifecycle";

// ── PROJECT_STATUSES contract ─────────────────────────────────────────────

describe("PROJECT_STATUSES", () => {
  it("is exactly the five lifecycle states with no published", () => {
    expect(PROJECT_STATUSES).toEqual([
      "draft",
      "ready",
      "in_progress",
      "review",
      "approved",
    ]);
    expect(PROJECT_STATUSES).not.toContain("published");
  });
});

// ── isProjectStatus ────────────────────────────────────────────────────────

describe("isProjectStatus", () => {
  it("accepts every declared status", () => {
    for (const status of PROJECT_STATUSES) {
      expect(isProjectStatus(status)).toBe(true);
    }
  });

  it("rejects published (publication belongs to event/invitation)", () => {
    expect(isProjectStatus("published")).toBe(false);
  });

  it("rejects an unknown status", () => {
    expect(isProjectStatus("shipped")).toBe(false);
  });
});

// ── Transition map: forward adjacency only ─────────────────────────────────

describe("PROJECT_TRANSITIONS", () => {
  it("declares the linear forward chain draft → ready → in_progress → review → approved", () => {
    expect(PROJECT_TRANSITIONS.draft).toEqual(["ready"]);
    expect(PROJECT_TRANSITIONS.ready).toEqual(["in_progress"]);
    expect(PROJECT_TRANSITIONS.in_progress).toEqual(["review"]);
    expect(PROJECT_TRANSITIONS.review).toEqual(["approved"]);
  });

  it("approved is terminal", () => {
    expect(PROJECT_TRANSITIONS.approved).toEqual([]);
  });
});

// ── canTransition ──────────────────────────────────────────────────────────

describe("canTransition", () => {
  it("accepts every adjacent forward transition", () => {
    const chain: Array<[ProjectStatus, ProjectStatus]> = [
      ["draft", "ready"],
      ["ready", "in_progress"],
      ["in_progress", "review"],
      ["review", "approved"],
    ];
    for (const [from, to] of chain) {
      expect(canTransition(from, to)).toBe(true);
    }
  });

  it("rejects backward transitions", () => {
    expect(canTransition("approved", "review")).toBe(false);
    expect(canTransition("review", "in_progress")).toBe(false);
    expect(canTransition("in_progress", "ready")).toBe(false);
    expect(canTransition("ready", "draft")).toBe(false);
  });

  it("rejects skipping a lifecycle step", () => {
    expect(canTransition("draft", "in_progress")).toBe(false);
    expect(canTransition("ready", "approved")).toBe(false);
  });

  it("rejects a no-op transition", () => {
    expect(canTransition("draft", "draft")).toBe(false);
  });

  it("rejects transitions from a terminal state", () => {
    for (const to of PROJECT_STATUSES) {
      expect(canTransition("approved", to)).toBe(false);
    }
  });

  it("rejects published as a source or target", () => {
    expect(canTransition("published", "ready")).toBe(false);
    expect(canTransition("draft", "published")).toBe(false);
    expect(canTransition("approved", "published")).toBe(false);
  });
});

// ── validTargets ───────────────────────────────────────────────────────────

describe("validTargets", () => {
  it("returns the single next step for a non-terminal state", () => {
    expect(validTargets("draft")).toEqual(["ready"]);
    expect(validTargets("review")).toEqual(["approved"]);
  });

  it("returns an empty list for a terminal state", () => {
    expect(validTargets("approved")).toEqual([]);
  });

  it("returns an empty list for unknown or legacy statuses", () => {
    expect(validTargets("published")).toEqual([]);
    expect(validTargets("shipped")).toEqual([]);
  });
});

// ── transitionError ────────────────────────────────────────────────────────

describe("transitionError", () => {
  it("returns null for a valid transition", () => {
    expect(transitionError("draft", "ready")).toBeNull();
  });

  it("describes a backward transition", () => {
    expect(transitionError("approved", "review")).toContain("approved");
    expect(transitionError("approved", "review")).toContain("review");
  });

  it("describes an unknown source state", () => {
    expect(transitionError("published", "ready")).not.toBeNull();
  });

  it("rejects published as a target with a specific message", () => {
    const message = transitionError("approved", "published");
    expect(message).not.toBeNull();
    if (message) expect(message.toLowerCase()).toContain("published");
  });
});

// ── buildTransitionActivity (actor-attributed audit entry) ─────────────────

describe("buildTransitionActivity", () => {
  it("builds a project_status_changed entry with actor and from/to metadata", () => {
    const entry = buildTransitionActivity("draft", "ready", "admin-user-1");
    expect(entry.event_type).toBe("project_status_changed");
    expect(entry.actor_user_id).toBe("admin-user-1");
    expect(entry.metadata).toEqual({ from: "draft", to: "ready" });
    expect(new Date(entry.occurred_at).toISOString()).toBe(entry.occurred_at);
  });

  it("throws on an invalid transition (fail closed, never logs a bogus move)", () => {
    expect(() => buildTransitionActivity("approved", "review", "admin-user-1")).toThrow();
    expect(() => buildTransitionActivity("draft", "published", "admin-user-1")).toThrow();
  });
});