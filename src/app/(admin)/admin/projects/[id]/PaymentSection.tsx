"use client";

import { AgreedTotalForm } from "./AgreedTotalForm";
import { PaymentSummaryCard } from "./PaymentSummaryCard";
import { RegisterManualPaymentForm } from "./RegisterManualPaymentForm";
import type { ProjectPaymentSummary } from "@/lib/payments/types";

export function PaymentSection({
  projectId,
  agreedTotal,
  summary,
  summaryError,
}: {
  projectId: string;
  agreedTotal: number | null;
  summary: ProjectPaymentSummary | null;
  summaryError: string | null;
}) {
  return (
    <div className="space-y-4">
      <AgreedTotalForm projectId={projectId} initialTotal={agreedTotal} />
      <PaymentSummaryCard summary={summary} error={summaryError} />
      <RegisterManualPaymentForm projectId={projectId} summary={summary} />
    </div>
  );
}
