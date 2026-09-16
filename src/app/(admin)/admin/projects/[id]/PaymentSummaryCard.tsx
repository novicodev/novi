import type { ProjectPaymentSummary } from "@/lib/payments/types";

const STATUS_LABELS: Record<ProjectPaymentSummary["paymentStatus"], string> = {
  unpriced: "Precio por definir",
  unpaid: "Sin pagos",
  partial: "Pago parcial",
  paid: "Pagado",
  overpaid: "Sobrepago",
};

const STATUS_STYLES: Record<ProjectPaymentSummary["paymentStatus"], string> = {
  unpriced: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  unpaid: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  partial: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
  paid: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  overpaid: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
};

export function formatCopAmount(value: number | null): string {
  if (value === null) return "Por definir";
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

export function paymentStatusLabel(status: ProjectPaymentSummary["paymentStatus"]): string {
  return STATUS_LABELS[status];
}

export function PaymentSummaryCard({
  summary,
  error,
}: {
  summary: ProjectPaymentSummary | null;
  error: string | null;
}) {
  if (!summary) {
    return (
      <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10" aria-live="polite">
        <h2 className="text-sm font-semibold">Resumen financiero</h2>
        <p className="mt-2 text-sm text-red-600 dark:text-red-400">
          {error ?? "No se pudo cargar el resumen financiero."}
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10" aria-label="Resumen financiero">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Resumen financiero</h2>
          <p className="mt-1 text-xs text-zinc-500">Solo los pagos confirmados cuentan como pagados.</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[summary.paymentStatus]}`}>
          {STATUS_LABELS[summary.paymentStatus]}
        </span>
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border p-3 dark:border-zinc-800">
          <dt className="text-xs text-zinc-500">Total acordado</dt>
          <dd className="mt-1 text-sm font-semibold">{formatCopAmount(summary.total)}</dd>
        </div>
        <div className="rounded-lg border p-3 dark:border-zinc-800">
          <dt className="text-xs text-zinc-500">Pagado</dt>
          <dd className="mt-1 text-sm font-semibold">{formatCopAmount(summary.paidAmount)}</dd>
        </div>
        <div className="rounded-lg border p-3 dark:border-zinc-800">
          <dt className="text-xs text-zinc-500">{summary.paymentStatus === "overpaid" ? "Sobrepago" : "Pendiente"}</dt>
          <dd className={`mt-1 text-sm font-semibold ${summary.overpayment > 0 ? "text-rose-700 dark:text-rose-300" : ""}`}>
            {summary.paymentStatus === "unpriced" ? "Por definir" : formatCopAmount(summary.overpayment > 0 ? summary.overpayment : summary.balance)}
          </dd>
        </div>
        <div className="rounded-lg border p-3 dark:border-zinc-800">
          <dt className="text-xs text-zinc-500">Reembolsado</dt>
          <dd className="mt-1 text-sm font-semibold">{formatCopAmount(summary.refundedAmount)}</dd>
        </div>
      </dl>

      {summary.paymentStatus === "unpriced" && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          Define el total acordado para calcular el saldo. Puedes registrar pagos mientras el precio está por definir.
        </p>
      )}
    </section>
  );
}
