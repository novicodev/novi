import { describe, expect, it } from "vitest";
import { deriveOrderStatus, ORDER_STATUS_LABELS, type OrderStatusInput } from "./orderStatus";

function input(overrides: Partial<OrderStatusInput> = {}): OrderStatusInput {
  return {
    order: { status: "deposit_paid" },
    project: { status: "in_progress" },
    event: { status: "draft", draftFingerprint: null, publishedFingerprint: null },
    ...overrides,
  };
}

describe("deriveOrderStatus", () => {
  it("rule 1: a cancelled order is Cancelado, even when the invitation is published", () => {
    const result = deriveOrderStatus(input({
      order: { status: "cancelled" },
      event: { status: "published", draftFingerprint: "a", publishedFingerprint: "a" },
    }));
    expect(result).toEqual({ status: "cancelled", label: "Cancelado", hasUnpublishedChanges: false });
  });

  it("rule 2: a published event is Publicada regardless of project status", () => {
    for (const projectStatus of ["draft", "ready", "in_progress", "review", "approved"]) {
      const result = deriveOrderStatus(input({
        project: { status: projectStatus },
        event: { status: "published", draftFingerprint: "a", publishedFingerprint: "a" },
      }));
      expect(result).toEqual({ status: "published", label: "Publicada", hasUnpublishedChanges: false });
    }
  });

  it("rule 2 wins over an unpaid order (legacy publications before payment)", () => {
    const result = deriveOrderStatus(input({
      order: { status: "draft" },
      event: { status: "published", draftFingerprint: null, publishedFingerprint: null },
    }));
    expect(result?.status).toBe("published");
  });

  it("flags Cambios sin publicar when the saved draft differs from what is published", () => {
    const result = deriveOrderStatus(input({
      event: { status: "published", draftFingerprint: "new", publishedFingerprint: "old" },
    }));
    expect(result).toEqual({ status: "published", label: "Publicada", hasUnpublishedChanges: true });
  });

  it("does not flag changes when either fingerprint is missing", () => {
    expect(deriveOrderStatus(input({
      event: { status: "published", draftFingerprint: null, publishedFingerprint: "old" },
    }))?.hasUnpublishedChanges).toBe(false);
    expect(deriveOrderStatus(input({
      event: { status: "published", draftFingerprint: "new", publishedFingerprint: null },
    }))?.hasUnpublishedChanges).toBe(false);
  });

  it("flags changes when the data moved after the published draft was saved", () => {
    const event = { status: "published", draftFingerprint: "a", publishedFingerprint: "a", draftStale: true };
    expect(deriveOrderStatus(input({ event }))?.hasUnpublishedChanges).toBe(true);
    // Legacy publications have no runtime fingerprint and are stale by default.
    expect(deriveOrderStatus(input({ event: { ...event, draftFingerprint: null, publishedFingerprint: null } }))?.hasUnpublishedChanges).toBe(false);
  });

  it("never flags changes outside Publicada", () => {
    const result = deriveOrderStatus(input({
      event: { status: "draft", draftFingerprint: "new", publishedFingerprint: "old" },
    }));
    expect(result?.status).toBe("in_design");
    expect(result?.hasUnpublishedChanges).toBe(false);
  });

  it("rule 3: an unpaid order is Pendiente de pago even if the project already advanced", () => {
    for (const projectStatus of ["draft", "ready", "in_progress", "review", "approved"]) {
      const result = deriveOrderStatus(input({ order: { status: "draft" }, project: { status: projectStatus } }));
      expect(result).toEqual({ status: "pending_payment", label: "Pendiente de pago", hasUnpublishedChanges: false });
    }
  });

  it("rule 4: a draft project with a paid order is Recopilando datos", () => {
    expect(deriveOrderStatus(input({ project: { status: "draft" } }))?.status).toBe("collecting_data");
  });

  it.each(["ready", "in_progress"])("rule 5: project %s is En diseño", (projectStatus) => {
    expect(deriveOrderStatus(input({ project: { status: projectStatus } }))).toEqual({
      status: "in_design",
      label: "En diseño",
      hasUnpublishedChanges: false,
    });
  });

  it.each(["review", "approved"])("rule 6: project %s is En revisión", (projectStatus) => {
    expect(deriveOrderStatus(input({ project: { status: projectStatus } }))).toEqual({
      status: "in_review",
      label: "En revisión",
      hasUnpublishedChanges: false,
    });
  });

  it("reads legacy approved + published as Publicada and approved + unpublished as En revisión", () => {
    expect(deriveOrderStatus(input({
      project: { status: "approved" },
      event: { status: "published", draftFingerprint: null, publishedFingerprint: null },
    }))?.status).toBe("published");
    expect(deriveOrderStatus(input({
      project: { status: "approved" },
      event: null,
    }))?.status).toBe("in_review");
  });

  describe("projects without an order skip rule 3", () => {
    it.each([
      ["draft", "collecting_data"],
      ["ready", "in_design"],
      ["in_progress", "in_design"],
      ["review", "in_review"],
      ["approved", "in_review"],
    ] as const)("project %s without order is %s", (projectStatus, expected) => {
      expect(deriveOrderStatus(input({ order: null, project: { status: projectStatus } }))?.status).toBe(expected);
    });

    it("still reports Publicada for a published event without order", () => {
      expect(deriveOrderStatus(input({
        order: null,
        project: { status: "draft" },
        event: { status: "published", draftFingerprint: null, publishedFingerprint: null },
      }))?.status).toBe("published");
    });
  });

  it("works without an event", () => {
    expect(deriveOrderStatus(input({ event: null, project: { status: "ready" } }))?.status).toBe("in_design");
  });

  it("returns null for an unknown project status instead of guessing", () => {
    expect(deriveOrderStatus(input({ project: { status: "published" } }))).toBeNull();
  });

  it("only ever produces the six visible labels", () => {
    expect(Object.values(ORDER_STATUS_LABELS).sort()).toEqual(
      ["Cancelado", "En diseño", "En revisión", "Pendiente de pago", "Publicada", "Recopilando datos"].sort(),
    );
  });
});
