import { orderTabHref } from "./orderTabs";
/**
 * Order header (#374): the five-step bar and the single next action shown on
 * top of `/admin/projects/[id]`, derived from `deriveOrderStatus` (#373).
 * Pure: no data access, no side effects.
 */

import { ORDER_STATUS_LABELS, type OrderStatus } from "./orderStatus";

/** The visible progress bar. Cancelado sits outside it. */
export const ORDER_PROGRESS_STEPS = (["pending_payment", "collecting_data", "in_design", "in_review", "published"] as const)
  .map((status) => ({ status, label: ORDER_STATUS_LABELS[status] }));

/** Position on the bar, or -1 for Cancelado and an underivable status. */
export function orderProgressIndex(status: OrderStatus | null): number {
  return ORDER_PROGRESS_STEPS.findIndex((step) => step.status === status);
}

export interface OrderNextAction {
  label: string;
  href: string;
  /** Opens in a new browser tab (the public invitation). */
  external: boolean;
}

export interface OrderNextActionContext {
  projectId: string;
  publicPath: string;
  /** The payment to start is covered (or excepted) and only enabling the form is left. */
  readyToActivate?: boolean;
  /** From `deriveOrderStatus`: what is public is older than the order's data. */
  hasUnpublishedChanges?: boolean;
}

/**
 * One action per status. Links open the tab that holds the work (#375).
 */
export function nextOrderAction(status: OrderStatus | null, { projectId, publicPath, readyToActivate = false, hasUnpublishedChanges = false }: OrderNextActionContext): OrderNextAction | null {
  switch (status) {
    case "pending_payment":
      if (readyToActivate) return { label: "Habilitar formulario", href: orderTabHref(projectId, "datos", "formulario-privado"), external: false };
      return { label: "Registrar pago", href: orderTabHref(projectId, "pagos"), external: false };
    case "collecting_data":
      return { label: "Copiar link del formulario", href: orderTabHref(projectId, "datos", "formulario-privado"), external: false };
    case "in_design":
      return { label: "Abrir diseño", href: orderTabHref(projectId, "diseno", "produccion"), external: false };
    case "in_review":
      return { label: "Publicar", href: orderTabHref(projectId, "diseno", "produccion"), external: false };
    case "published":
      if (hasUnpublishedChanges) return { label: "Revisar y publicar cambios", href: orderTabHref(projectId, "diseno", "produccion"), external: false };
      return { label: "Ver invitación", href: publicPath, external: true };
    default:
      return null;
  }
}

const EVENT_TYPE_LABELS: Record<string, string> = {
  boda: "Boda",
  xv: "15 años",
  cumpleanos: "Cumpleaños",
  "first-communion": "Primera Comunión",
  otro: "Otro",
};

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];

/** "Boda · 14 feb 2027". `events.date` is a calendar date, so no time zone shift. */
export function formatEventHeadline(type: string | null, date: string | null): string {
  const typeLabel = (type && EVENT_TYPE_LABELS[type]) || "Evento";
  const match = date ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) : null;
  const month = match ? MONTHS[Number(match[2]) - 1] : undefined;
  const dateLabel = match && month ? `${Number(match[3])} ${month} ${match[1]}` : "Fecha por confirmar";
  return `${typeLabel} · ${dateLabel}`;
}
