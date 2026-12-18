import { describe, expect, it } from "vitest";
import { deriveOrderStatus, hasUnpublishedRuntimeChanges } from "./orderStatus";

const draftEvent = { status: "draft" };
const publishedEvent = { status: "published" };

describe("deriveOrderStatus", () => {
  it("shows a cancelled order as Cancelado, even when published", () => {
    const status = deriveOrderStatus({ orderStatus: "cancelled", projectStatus: "review", event: publishedEvent });
    expect(status).toEqual({ key: "cancelled", label: "Cancelado", step: null, hasUnpublishedChanges: false });
  });

  it("shows a published event as Publicada regardless of project status", () => {
    for (const projectStatus of ["draft", "ready", "in_progress", "review", "approved"]) {
      const status = deriveOrderStatus({ orderStatus: "deposit_paid", projectStatus, event: publishedEvent });
      expect(status.key).toBe("published");
      expect(status.label).toBe("Publicada");
      expect(status.step).toBe(4);
    }
  });

  it("flags unpublished changes only on published orders", () => {
    expect(deriveOrderStatus({ orderStatus: "deposit_paid", projectStatus: "review", event: { status: "published", hasUnpublishedChanges: true } }).hasUnpublishedChanges).toBe(true);
    expect(deriveOrderStatus({ orderStatus: "deposit_paid", projectStatus: "in_progress", event: { status: "draft", hasUnpublishedChanges: true } }).hasUnpublishedChanges).toBe(false);
  });

  it("shows an unpaid order as Pendiente de pago", () => {
    const status = deriveOrderStatus({ orderStatus: "draft", projectStatus: "draft", event: draftEvent });
    expect(status).toMatchObject({ key: "pending_payment", label: "Pendiente de pago", step: 0 });
  });

  it("shows a paid order waiting for client data as Recopilando datos", () => {
    expect(deriveOrderStatus({ orderStatus: "deposit_paid", projectStatus: "draft", event: draftEvent })).toMatchObject({ key: "collecting_data", label: "Recopilando datos", step: 1 });
  });

  it("joins ready and in_progress as En diseño", () => {
    for (const projectStatus of ["ready", "in_progress"]) {
      expect(deriveOrderStatus({ orderStatus: "deposit_paid", projectStatus, event: draftEvent })).toMatchObject({ key: "in_design", label: "En diseño", step: 2 });
    }
  });

  it("reads review and legacy approved as En revisión", () => {
    for (const projectStatus of ["review", "approved"]) {
      expect(deriveOrderStatus({ orderStatus: "deposit_paid", projectStatus, event: draftEvent })).toMatchObject({ key: "in_review", label: "En revisión", step: 3 });
    }
  });

  it("skips the payment rule for projects without an order", () => {
    expect(deriveOrderStatus({ orderStatus: null, projectStatus: "draft", event: null }).key).toBe("collecting_data");
    expect(deriveOrderStatus({ orderStatus: null, projectStatus: "in_progress", event: draftEvent }).key).toBe("in_design");
    expect(deriveOrderStatus({ orderStatus: null, projectStatus: "review", event: publishedEvent }).key).toBe("published");
  });

  it("falls back to En diseño for unknown legacy project statuses", () => {
    expect(deriveOrderStatus({ orderStatus: "deposit_paid", projectStatus: "published", event: draftEvent }).key).toBe("in_design");
  });
});

describe("hasUnpublishedRuntimeChanges", () => {
  const a = "a".repeat(64);
  const b = "b".repeat(64);

  it("is false when the published fingerprint matches a fresh draft", () => {
    expect(hasUnpublishedRuntimeChanges({ draftFingerprint: a, publishedFingerprint: a, draftStale: false })).toBe(false);
  });

  it("is true when a newer draft was saved or sources changed", () => {
    expect(hasUnpublishedRuntimeChanges({ draftFingerprint: b, publishedFingerprint: a, draftStale: false })).toBe(true);
    expect(hasUnpublishedRuntimeChanges({ draftFingerprint: a, publishedFingerprint: a, draftStale: true })).toBe(true);
  });

  it("is false for legacy events without runtime fingerprints", () => {
    expect(hasUnpublishedRuntimeChanges({ draftFingerprint: null, publishedFingerprint: null, draftStale: true })).toBe(false);
    expect(hasUnpublishedRuntimeChanges({ draftFingerprint: a, publishedFingerprint: undefined, draftStale: false })).toBe(false);
  });
});
