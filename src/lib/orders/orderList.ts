/**
 * Order list helpers (#378): derive the single status for many projects at
 * once, count it for the dashboard and map it to `/admin/projects?filter=`.
 * Pure: callers pass the rows they already read.
 */

import { deriveOrderStatus, type DerivedOrderStatus, type OrderStatus } from "./orderStatus";
import { ORDER_PROGRESS_STEPS } from "./orderHeader";

export interface OrderListProjectRow { id: string; status: string; order_id: string | null }
export interface OrderListOrderRow { id: string; status: string }
export interface OrderListEventRow {
  project_id: string | null;
  status: string;
  runtime_draft_fingerprint?: string | null;
  runtime_published_fingerprint?: string | null;
  runtime_draft_stale?: boolean | null;
}

/** Derived status per project id; `null` when it cannot be derived honestly. */
export function deriveProjectOrderStatuses({ projects, orders, events }: {
  projects: OrderListProjectRow[];
  orders: OrderListOrderRow[];
  events: OrderListEventRow[];
}): Map<string, DerivedOrderStatus | null> {
  const orderStatusById = new Map(orders.map((order) => [order.id, order.status]));
  const eventByProject = new Map(events.filter((ev) => ev.project_id).map((ev) => [ev.project_id as string, ev]));
  return new Map(projects.map((project) => {
    const orderStatus = project.order_id ? orderStatusById.get(project.order_id) : undefined;
    // An order that could not be read is unknown, not absent: skip the label.
    if (project.order_id && orderStatus === undefined) return [project.id, null];
    const ev = eventByProject.get(project.id);
    return [project.id, deriveOrderStatus({
      order: orderStatus ? { status: orderStatus } : null,
      project: { status: project.status },
      event: ev
        ? {
            status: ev.status,
            draftFingerprint: ev.runtime_draft_fingerprint ?? null,
            publishedFingerprint: ev.runtime_published_fingerprint ?? null,
            draftStale: ev.runtime_draft_stale ?? false,
          }
        : null,
    })];
  }));
}

export type OrderProgressStatus = (typeof ORDER_PROGRESS_STEPS)[number]["status"];

/** One counter per step of the bar, in bar order. Cancelado and unknown are left out. */
export function countOrderStatuses(statuses: Iterable<DerivedOrderStatus | null>): Record<OrderProgressStatus, number> {
  const counts = Object.fromEntries(ORDER_PROGRESS_STEPS.map((step) => [step.status, 0])) as Record<OrderProgressStatus, number>;
  for (const status of statuses) {
    if (status && status.status in counts) counts[status.status as OrderProgressStatus] += 1;
  }
  return counts;
}

export const ORDER_STATUS_FILTER_SLUGS: Record<OrderStatus, string> = {
  pending_payment: "pendiente-de-pago",
  collecting_data: "recopilando-datos",
  in_design: "en-diseno",
  in_review: "en-revision",
  published: "publicada",
  cancelled: "cancelado",
};

/** Slugs older dashboard links used for `projects.status`. */
const LEGACY_FILTERS: Record<string, OrderStatus> = {
  listo: "in_design",
  revision: "in_review",
  borrador: "collecting_data",
};

export function orderStatusListHref(status: OrderStatus): string {
  return `/admin/projects?filter=${ORDER_STATUS_FILTER_SLUGS[status]}`;
}

export function orderStatusFromFilter(filter: string | undefined): OrderStatus | undefined {
  if (!filter) return undefined;
  const match = (Object.entries(ORDER_STATUS_FILTER_SLUGS) as [OrderStatus, string][]).find(([, slug]) => slug === filter);
  return match?.[0] ?? LEGACY_FILTERS[filter];
}
