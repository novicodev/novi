/**
 * Single visible status of an order (#373, design for #360).
 *
 * Derived on read from columns that already exist — `orders.status`,
 * `projects.status` and `events.status` — so no migration or new column is
 * needed. Rules run in order and the first match wins:
 *
 *   1. order cancelled                      → Cancelado
 *   2. event published                      → Publicada
 *   3. order exists and is still `draft`    → Pendiente de pago
 *   4. project `draft`                      → Recopilando datos
 *   5. project `ready` | `in_progress`      → En diseño
 *   6. project `review` | `approved`        → En revisión
 *
 * Projects without an order (created directly or shared-runtime) skip rule 3.
 * Unknown project statuses (legacy rows) fall back to En diseño so the admin
 * still sees the order as in production rather than failing.
 */

export const ORDER_STATUS_STEPS = [
  "pending_payment",
  "collecting_data",
  "in_design",
  "in_review",
  "published",
] as const;

export type OrderStatusStep = (typeof ORDER_STATUS_STEPS)[number];
export type OrderStatusKey = OrderStatusStep | "cancelled";

export const ORDER_STATUS_LABELS: Record<OrderStatusKey, string> = {
  pending_payment: "Pendiente de pago",
  collecting_data: "Recopilando datos",
  in_design: "En diseño",
  in_review: "En revisión",
  published: "Publicada",
  cancelled: "Cancelado",
};

export interface OrderStatusInput {
  /** `orders.status` of the linked order, or null when the project has none. */
  orderStatus: string | null;
  /** `projects.status`. */
  projectStatus: string;
  /** The project's event, or null when it has none yet. */
  event: { status: string; hasUnpublishedChanges?: boolean } | null;
}

export interface OrderStatus {
  key: OrderStatusKey;
  label: string;
  /** Position in the five-step bar (0–4), or null when cancelled. */
  step: number | null;
  /** Published, but a newer saved draft has not been published yet. */
  hasUnpublishedChanges: boolean;
}

function build(key: OrderStatusKey, hasUnpublishedChanges = false): OrderStatus {
  return {
    key,
    label: ORDER_STATUS_LABELS[key],
    step: key === "cancelled" ? null : ORDER_STATUS_STEPS.indexOf(key),
    hasUnpublishedChanges,
  };
}

export function deriveOrderStatus({ orderStatus, projectStatus, event }: OrderStatusInput): OrderStatus {
  if (orderStatus === "cancelled") return build("cancelled");
  if (event?.status === "published") return build("published", event.hasUnpublishedChanges === true);
  if (orderStatus === "draft") return build("pending_payment");
  switch (projectStatus) {
    case "draft":
      return build("collecting_data");
    case "review":
    case "approved":
      return build("in_review");
    default:
      return build("in_design");
  }
}

/**
 * True when the saved runtime draft differs from what is published. Legacy
 * events without runtime fingerprints never report unpublished changes.
 */
export function hasUnpublishedRuntimeChanges(input: {
  draftFingerprint: string | null | undefined;
  publishedFingerprint: string | null | undefined;
  draftStale: boolean | null | undefined;
}): boolean {
  if (!input.draftFingerprint || !input.publishedFingerprint) return false;
  return input.draftFingerprint !== input.publishedFingerprint || input.draftStale === true;
}
