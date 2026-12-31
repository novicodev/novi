/**
 * Single visible order status, derived from existing tables (#373).
 *
 * A sale currently carries four independent state machines
 * (`service_requests`, `orders`, `projects`, `events`). The admin shows one
 * status per order computed from `orders.status`, `projects.status` and
 * `events.status` — no column, no migration, no rewrite of stored states.
 *
 * Rules are evaluated in order; the first match wins:
 *   1. orders.status = 'cancelled'               → Cancelado
 *   2. events.status = 'published'               → Publicada
 *   3. an order exists and orders.status = 'draft' → Pendiente de pago
 *   4. projects.status = 'draft'                 → Recopilando datos
 *   5. projects.status in (ready, in_progress)   → En diseño
 *   6. projects.status in (review, approved)     → En revisión
 *
 * Projects without an order (created directly or shared-runtime) skip rule 3.
 * Legacy `approved` reads as En revisión, or Publicada once the event is
 * published. An unknown project status yields `null` rather than a guess.
 */

export const ORDER_STATUSES = [
  "pending_payment",
  "collecting_data",
  "in_design",
  "in_review",
  "published",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Pendiente de pago",
  collecting_data: "Recopilando datos",
  in_design: "En diseño",
  in_review: "En revisión",
  published: "Publicada",
  cancelled: "Cancelado",
};

export interface OrderStatusInput {
  order: { status: string } | null;
  project: { status: string };
  event: {
    status: string;
    /** `events.runtime_draft_fingerprint`: the saved draft. */
    draftFingerprint?: string | null;
    /** `events.runtime_published_fingerprint`: what is public. */
    publishedFingerprint?: string | null;
    /** `events.runtime_draft_stale`: answers, settings or photos changed after the draft was saved. */
    draftStale?: boolean;
  } | null;
}

export interface DerivedOrderStatus {
  status: OrderStatus;
  label: string;
  /** Publicada, but the data or the saved draft is newer than what is published. */
  hasUnpublishedChanges: boolean;
}

function derived(status: OrderStatus, hasUnpublishedChanges = false): DerivedOrderStatus {
  return { status, label: ORDER_STATUS_LABELS[status], hasUnpublishedChanges };
}

export function deriveOrderStatus({ order, project, event }: OrderStatusInput): DerivedOrderStatus | null {
  if (order?.status === "cancelled") return derived("cancelled");

  if (event?.status === "published") {
    const draft = event.draftFingerprint ?? null;
    const published = event.publishedFingerprint ?? null;
    return derived("published", published !== null && (event.draftStale === true || (draft !== null && draft !== published)));
  }

  if (order && order.status === "draft") return derived("pending_payment");

  switch (project.status) {
    case "draft":
      return derived("collecting_data");
    case "ready":
    case "in_progress":
      return derived("in_design");
    case "review":
    case "approved":
      return derived("in_review");
    default:
      return null;
  }
}
