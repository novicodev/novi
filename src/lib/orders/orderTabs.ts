/**
 * Tabs of the unified order page (/admin/projects/[id], #375).
 *
 * Each tab is its own URL (`?tab=`) so the server loads only that tab's data.
 * Unknown or missing values open Resumen.
 */
export const ORDER_TABS = [
  { id: "resumen", label: "Resumen" },
  { id: "datos", label: "Datos y fotos" },
  { id: "diseno", label: "Diseño" },
  { id: "pagos", label: "Pagos" },
  { id: "invitados", label: "Invitados" },
] as const;

export type OrderTab = (typeof ORDER_TABS)[number]["id"];

const TAB_IDS = new Set<string>(ORDER_TABS.map((tab) => tab.id));

export function parseOrderTab(raw: string | string[] | undefined): OrderTab {
  return typeof raw === "string" && TAB_IDS.has(raw) ? (raw as OrderTab) : "resumen";
}

export function orderTabHref(projectId: string, tab: OrderTab, anchor?: string): string {
  return `/admin/projects/${projectId}?tab=${tab}${anchor ? `#${anchor}` : ""}`;
}

/** Reads beyond the header that each tab needs. Tasks, activity and implementations are no longer shown. */
export type OrderLoad =
  | "activation"
  | "onboarding"
  | "clientInformation"
  | "assets"
  | "correction"
  | "organizer"
  | "agreedTotal"
  | "paymentSummary"
  | "paymentHistory"
  | "wompi"
  | "guests";

export const ORDER_TAB_LOADS: Record<OrderTab, readonly OrderLoad[]> = {
  resumen: ["activation", "onboarding", "agreedTotal", "paymentSummary"],
  datos: ["activation", "onboarding", "clientInformation", "assets", "correction"],
  diseno: ["assets", "paymentSummary"],
  pagos: ["activation", "onboarding", "agreedTotal", "paymentSummary", "paymentHistory", "wompi"],
  invitados: ["activation", "organizer", "guests"],
};
