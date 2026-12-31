import { deriveProjectOrderStatuses, type OrderListEventRow, type OrderListOrderRow } from "@/lib/orders/orderList";
import type { OrderStatus } from "@/lib/orders/orderStatus";
import { toE164 } from "./phone";

export interface OrderMatchRows {
  customers: { id: string; phone: string | null }[];
  projects: { id: string; customer_id: string; order_id: string | null; status: string; created_at: string }[];
  orders: OrderListOrderRow[];
  events: OrderListEventRow[];
  requests: {
    id: string;
    project_id: string | null;
    public_ref: string | null;
    contact_channel: string;
    contact_value: string | null;
    created_at: string;
  }[];
}

export type OrderMatch =
  | {
      kind: "project";
      projectId: string;
      customerId: string;
      reference: string | null;
      status: OrderStatus | null;
      label: string | null;
      /** Other projects of the same phone, newest first. */
      otherProjectIds: string[];
    }
  | { kind: "request"; requestId: string; reference: string | null; otherRequestIds: string[] };

const newestFirst = <T extends { created_at: string }>(a: T, b: T) => b.created_at.localeCompare(a.created_at);

/**
 * Finds the order a WhatsApp phone belongs to. Phones are stored as free text,
 * so both sides are normalized to E.164 before comparing. The newest project
 * that is not cancelled wins; without projects, the newest unconverted
 * WhatsApp request.
 */
export function matchOrderForPhone(phone: string, rows: OrderMatchRows): OrderMatch | null {
  const target = toE164(phone);
  if (!target) return null;

  const customerIds = new Set(rows.customers.filter((c) => toE164(c.phone) === target).map((c) => c.id));
  const projects = rows.projects.filter((p) => customerIds.has(p.customer_id)).sort(newestFirst);
  if (projects.length > 0) {
    const statuses = deriveProjectOrderStatuses({ projects, orders: rows.orders, events: rows.events });
    const chosen = projects.find((p) => statuses.get(p.id)?.status !== "cancelled") ?? projects[0];
    const derived = statuses.get(chosen.id) ?? null;
    const request = rows.requests.filter((r) => r.project_id === chosen.id).sort(newestFirst)[0];
    return {
      kind: "project",
      projectId: chosen.id,
      customerId: chosen.customer_id,
      reference: request?.public_ref ?? null,
      status: derived?.status ?? null,
      label: derived?.label ?? null,
      otherProjectIds: projects.filter((p) => p.id !== chosen.id).map((p) => p.id),
    };
  }

  const requests = rows.requests
    .filter((r) => !r.project_id && r.contact_channel === "whatsapp" && toE164(r.contact_value) === target)
    .sort(newestFirst);
  if (requests.length === 0) return null;
  return { kind: "request", requestId: requests[0].id, reference: requests[0].public_ref, otherRequestIds: requests.slice(1).map((r) => r.id) };
}

/** The order or the open request behind a request reference, whatever phone or email it has. */
export function matchOrderForReference(reference: string, rows: OrderMatchRows): OrderMatch | null {
  const request = rows.requests.find((r) => r.public_ref === reference);
  if (!request) return null;
  if (!request.project_id) return { kind: "request", requestId: request.id, reference, otherRequestIds: [] };
  const project = rows.projects.find((p) => p.id === request.project_id);
  if (!project) return null;
  const derived = deriveProjectOrderStatuses({ projects: [project], orders: rows.orders, events: rows.events }).get(project.id) ?? null;
  return {
    kind: "project",
    projectId: project.id,
    customerId: project.customer_id,
    reference,
    status: derived?.status ?? null,
    label: derived?.label ?? null,
    otherProjectIds: rows.projects.filter((p) => p.customer_id === project.customer_id && p.id !== project.id).sort(newestFirst).map((p) => p.id),
  };
}
