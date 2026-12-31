import type { ProjectPayment } from "@/lib/payments/types";
import { formatCopAmount } from "./PaymentSummaryCard";
import { EditManualPaymentForm } from "./EditManualPaymentForm";
import { MarkRefundedForm } from "./MarkRefundedForm";

const TYPE_LABELS: Record<ProjectPayment["paymentType"], string> = {
  deposit: "Anticipo",
  balance: "Saldo",
  full: "Pago completo",
  addon: "Addon",
  other: "Otro",
};

const METHOD_LABELS: Record<ProjectPayment["method"], string> = {
  nequi: "Nequi",
  daviplata: "Daviplata",
  bancolombia: "Bancolombia",
  cash: "Efectivo",
  other: "Otro",
  pse: "PSE",
  card: "Tarjeta",
};

const STATUS_LABELS: Record<ProjectPayment["status"], string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  rejected: "Rechazado",
  refunded: "Reembolsado",
};

const STATUS_STYLES: Record<ProjectPayment["status"], string> = {
  pending: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
  confirmed: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  rejected: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
  refunded: "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
};

function formatPaymentDate(iso: string | null): string {
  if (!iso) return "Fecha por confirmar";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Fecha por confirmar";
  return date.toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).replace(/[\u00a0\u202f]/g, " ");
}

export function PaymentHistory({
  projectId,
  payments,
  error,
}: {
  projectId: string;
  payments: ProjectPayment[] | null;
  error: string | null;
}) {
  return (
    <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10" aria-label="Historial de pagos">
      <div>
        <h2 className="text-sm font-semibold">Historial de pagos</h2>
        <p className="mt-1 text-xs text-zinc-500">Todos los registros del proyecto, incluidos pagos pendientes, rechazados y reembolsados.</p>
      </div>

      {payments === null ? (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">
          {error ?? "No se pudo cargar el historial de pagos."}
        </p>
      ) : payments.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed p-6 text-center text-sm text-zinc-500 dark:border-zinc-800">
          Aún no hay pagos registrados en este proyecto.
        </p>
      ) : (
        <ol className="mt-4 space-y-3">
          {payments.map((payment) => (
            <li key={payment.id} className="rounded-xl border p-4 dark:border-zinc-800">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold">{TYPE_LABELS[payment.paymentType]}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[payment.status]}`}>
                      {STATUS_LABELS[payment.status]}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">{METHOD_LABELS[payment.method]}{payment.source === "gateway" ? " con Wompi" : ""} · {formatPaymentDate(payment.paidAt)}</p>
                </div>
                <p className="text-sm font-semibold">{formatCopAmount(payment.amount)}</p>
              </div>

              <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-zinc-500">Registrado</dt>
                  <dd className="mt-0.5">{payment.createdByUserId ? "Por admin" : "Por sistema"}</dd>
                </div>
                {payment.reference && (
                  <div>
                    <dt className="text-zinc-500">Referencia</dt>
                    <dd className="mt-0.5 break-words">{payment.reference}</dd>
                  </div>
                )}
                {payment.notes && (
                  <div className="sm:col-span-2">
                    <dt className="text-zinc-500">Notas</dt>
                    <dd className="mt-0.5 whitespace-pre-wrap break-words">{payment.notes}</dd>
                  </div>
                )}
              </dl>

              {payment.receiptAssetId && (
                <a
                  href={`/admin/projects/${projectId}/payments/${payment.id}/receipt`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  Ver comprobante
                </a>
              )}
              {payment.source === "manual" && <EditManualPaymentForm projectId={projectId} payment={payment} />}
              {payment.source === "gateway" && payment.status === "confirmed" && <MarkRefundedForm projectId={projectId} payment={payment} />}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
