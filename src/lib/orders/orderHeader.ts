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
  /** The project publishes from the runtime preview (NOVI_SIMPLE_PRODUCTION, #367). */
  simpleProduction: boolean;
}

/**
 * One action per status. Anchors point at the Resumen sections that hold the
 * work today; #375/#377 move them into their own tabs.
 */
export function nextOrderAction(status: OrderStatus | null, { projectId, publicPath, simpleProduction }: OrderNextActionContext): OrderNextAction | null {
  const page = `/admin/projects/${projectId}`;
  switch (status) {
    case "pending_payment":
      return { label: "Registrar pago", href: `${page}?tab=pagos`, external: false };
    case "collecting_data":
      return { label: "Copiar link del formulario", href: `${page}#formulario-privado`, external: false };
    case "in_design":
      return { label: "Abrir diseño", href: `${page}#produccion`, external: false };
    case "in_review":
      return { label: "Publicar", href: simpleProduction ? `${page}/runtime-preview` : `${page}#produccion`, external: false };
    case "published":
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
