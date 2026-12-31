import type { ProjectPaymentSummary } from "./types";

const money = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

/** Shown next to Publicar. It informs and never blocks: publishing with a balance is the operator's call. */
export function publishBalanceNotice(summary: Pick<ProjectPaymentSummary, "balance"> | null): string | null {
  if (!summary) return "No pudimos verificar el saldo. Revísalo en Pagos antes de publicar.";
  if (summary.balance === null || summary.balance <= 0) return null;
  return `Saldo pendiente: ${money.format(summary.balance)}. Puedes publicar, pero el pedido no está pagado por completo.`;
}
