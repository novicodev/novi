import { describe, expect, it } from "vitest";
import {
  countOrderStatuses,
  deriveProjectOrderStatuses,
  orderStatusFromFilter,
  orderStatusListHref,
  ORDER_STATUS_FILTER_SLUGS,
} from "./orderList";
import { ORDER_PROGRESS_STEPS } from "./orderHeader";

describe("deriveProjectOrderStatuses", () => {
  const events = [
    { project_id: "pub", status: "published", runtime_draft_fingerprint: "b", runtime_published_fingerprint: "a" },
    { project_id: "rev", status: "draft", runtime_draft_fingerprint: null, runtime_published_fingerprint: null },
  ];

  it("derives one status per project from the rows the page already reads", () => {
    const result = deriveProjectOrderStatuses({
      projects: [
        { id: "pay", status: "draft", order_id: "o-draft" },
        { id: "data", status: "draft", order_id: "o-paid" },
        { id: "design", status: "ready", order_id: null },
        { id: "rev", status: "review", order_id: "o-paid" },
        { id: "pub", status: "approved", order_id: "o-paid" },
        { id: "cancel", status: "in_progress", order_id: "o-cancel" },
      ],
      orders: [
        { id: "o-draft", status: "draft" },
        { id: "o-paid", status: "deposit_paid" },
        { id: "o-cancel", status: "cancelled" },
      ],
      events,
    });
    expect(Object.fromEntries([...result].map(([id, s]) => [id, s?.status ?? null]))).toEqual({
      pay: "pending_payment",
      data: "collecting_data",
      design: "in_design",
      rev: "in_review",
      pub: "published",
      cancel: "cancelled",
    });
    expect(result.get("pub")?.hasUnpublishedChanges).toBe(true);
  });

  it("leaves the status unknown when the project's order could not be read", () => {
    const result = deriveProjectOrderStatuses({
      projects: [{ id: "p", status: "draft", order_id: "missing" }],
      orders: [],
      events: [],
    });
    expect(result.get("p")).toBeNull();
  });
});

describe("countOrderStatuses", () => {
  it("counts the five bar states and ignores cancelled and unknown", () => {
    const counts = countOrderStatuses([
      { status: "pending_payment", label: "", hasUnpublishedChanges: false },
      { status: "pending_payment", label: "", hasUnpublishedChanges: false },
      { status: "published", label: "", hasUnpublishedChanges: true },
      { status: "cancelled", label: "", hasUnpublishedChanges: false },
      null,
    ]);
    expect(counts).toEqual({ pending_payment: 2, collecting_data: 0, in_design: 0, in_review: 0, published: 1 });
    expect(Object.keys(counts)).toEqual(ORDER_PROGRESS_STEPS.map((step) => step.status));
  });
});

describe("order list filter", () => {
  it("round-trips every status through its URL slug", () => {
    for (const [status, slug] of Object.entries(ORDER_STATUS_FILTER_SLUGS)) {
      expect(orderStatusListHref(status as keyof typeof ORDER_STATUS_FILTER_SLUGS)).toBe(`/admin/projects?filter=${slug}`);
      expect(orderStatusFromFilter(slug)).toBe(status);
    }
  });

  it("keeps old dashboard links working", () => {
    expect(orderStatusFromFilter("listo")).toBe("in_design");
    expect(orderStatusFromFilter("revision")).toBe("in_review");
    expect(orderStatusFromFilter("borrador")).toBe("collecting_data");
  });

  it("ignores unknown or missing filters", () => {
    expect(orderStatusFromFilter(undefined)).toBeUndefined();
    expect(orderStatusFromFilter("onboarding-activo")).toBeUndefined();
    expect(orderStatusFromFilter("nope")).toBeUndefined();
  });
});
