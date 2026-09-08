import { describe, expect, it } from "vitest";
import { calculateProjectPaymentSummary } from "./calculateProjectPaymentSummary";

const payment = (amount: number, status: "pending" | "confirmed" | "rejected" | "refunded") => ({ amount, status });

describe("calculateProjectPaymentSummary", () => {
  it.each([
    ["unpriced without payments", null, [], { paymentStatus: "unpriced", balance: null, paidAmount: 0, overpayment: 0, refundedAmount: 0 }],
    ["unpriced with a confirmed payment", null, [payment(50, "confirmed")], { paymentStatus: "unpriced", balance: null, paidAmount: 50, overpayment: 50, refundedAmount: 0 }],
    ["free project", 0, [], { paymentStatus: "paid", balance: 0, paidAmount: 0, overpayment: 0, refundedAmount: 0 }],
    ["unpaid project", 100, [], { paymentStatus: "unpaid", balance: 100, paidAmount: 0, overpayment: 0, refundedAmount: 0 }],
    ["partial project", 100, [payment(40, "confirmed")], { paymentStatus: "partial", balance: 60, paidAmount: 40, overpayment: 0, refundedAmount: 0 }],
    ["exact payment", 100, [payment(100, "confirmed")], { paymentStatus: "paid", balance: 0, paidAmount: 100, overpayment: 0, refundedAmount: 0 }],
    ["overpayment", 100, [payment(120, "confirmed")], { paymentStatus: "overpaid", balance: 0, paidAmount: 120, overpayment: 20, refundedAmount: 0 }],
    ["non-confirmed payments", 100, [payment(20, "pending"), payment(30, "rejected"), payment(40, "refunded")], { paymentStatus: "unpaid", balance: 100, paidAmount: 0, overpayment: 0, refundedAmount: 40 }],
    ["mixed payments", 100, [payment(60, "confirmed"), payment(20, "pending"), payment(10, "rejected"), payment(15, "refunded")], { paymentStatus: "partial", balance: 40, paidAmount: 60, overpayment: 0, refundedAmount: 15 }],
  ] as const)("%s", (_name, total, payments, expected) => {
    expect(calculateProjectPaymentSummary(total, payments)).toMatchObject(expected);
  });
});
