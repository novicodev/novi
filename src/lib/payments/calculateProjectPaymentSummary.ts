import type { PaymentStatus, ProjectPayment, ProjectPaymentSummary } from "./types";

type PaymentInput = Pick<ProjectPayment, "amount" | "status">;

function sumByStatus(payments: readonly PaymentInput[], status: PaymentStatus): number {
  return payments.reduce((total, payment) => total + (payment.status === status ? payment.amount : 0), 0);
}

/**
 * The single source of truth for derived financial figures. A missing agreed
 * price is deliberately not represented as a zero balance.
 */
export function calculateProjectPaymentSummary(
  total: number | null,
  payments: readonly PaymentInput[],
): ProjectPaymentSummary {
  const paidAmount = sumByStatus(payments, "confirmed");
  const refundedAmount = sumByStatus(payments, "refunded");

  if (total === null) {
    return {
      currency: "COP",
      paymentStatus: "unpriced",
      total: null,
      balance: null,
      paidAmount,
      overpayment: paidAmount,
      refundedAmount,
    };
  }

  const balance = Math.max(total - paidAmount, 0);
  const overpayment = Math.max(paidAmount - total, 0);
  const paymentStatus = paidAmount === total
    ? "paid"
    : paidAmount === 0
      ? "unpaid"
    : overpayment > 0
      ? "overpaid"
      : balance > 0
        ? "partial"
        : "paid";

  return { currency: "COP", paymentStatus, total, balance, paidAmount, overpayment, refundedAmount };
}
