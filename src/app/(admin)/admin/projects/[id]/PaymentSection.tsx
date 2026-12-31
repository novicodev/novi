"use client";

import { PAYMENT_MODE_LABELS, type PaymentConfiguration } from "@/lib/payments/paymentConfiguration";
import { AgreedTotalForm } from "./AgreedTotalForm";
import { PaymentSummaryCard } from "./PaymentSummaryCard";
import { RegisterManualPaymentForm } from "./RegisterManualPaymentForm";
import { PaymentHistory } from "./PaymentHistory";
import { WompiSection } from "./WompiSection";
import type { ProjectPayment, ProjectPaymentSummary, WompiPanel } from "@/lib/payments/types";

export function PaymentSection({
  projectId,
  paymentConfiguration,
  agreedTotal,
  summary,
  summaryError,
  paymentHistory,
  paymentHistoryError,
  wompi = null,
  wompiError = null,
}: {
  projectId: string;
  paymentConfiguration?: PaymentConfiguration | null;
  agreedTotal: number | null;
  summary: ProjectPaymentSummary | null;
  summaryError: string | null;
  paymentHistory: ProjectPayment[] | null;
  paymentHistoryError: string | null;
  wompi?: WompiPanel | null;
  wompiError?: string | null;
}) {
  return (
    <div className="space-y-4">
      <AgreedTotalForm projectId={projectId} initialTotal={agreedTotal} />
      {paymentConfiguration && (
        <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
          <h2 className="text-sm font-semibold">Opción de pago acordada</h2>
          <p className="mt-2 text-sm">{paymentConfiguration.amount === 0 ? "Sin pago para empezar" : paymentConfiguration.mode ? PAYMENT_MODE_LABELS[paymentConfiguration.mode] : "Pago para iniciar"} · {new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(paymentConfiguration.amount)} COP</p>
        </section>
      )}
      <PaymentSummaryCard summary={summary} error={summaryError} />
      <WompiSection projectId={projectId} panel={wompi} error={wompiError} />
      <RegisterManualPaymentForm projectId={projectId} summary={summary} paymentConfiguration={paymentConfiguration} />
      <PaymentHistory projectId={projectId} payments={paymentHistory} error={paymentHistoryError} />
    </div>
  );
}
