import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PaymentSummaryCard, formatCopAmount, paymentStatusLabel } from "./PaymentSummaryCard";
import type { ProjectPaymentSummary } from "@/lib/payments/types";

function summary(overrides: Partial<ProjectPaymentSummary> = {}): ProjectPaymentSummary {
  return {
    currency: "COP",
    paymentStatus: "unpaid",
    total: 100_000,
    balance: 100_000,
    paidAmount: 0,
    overpayment: 0,
    refundedAmount: 0,
    ...overrides,
  } as ProjectPaymentSummary;
}

describe("PaymentSummaryCard", () => {
  it.each([
    ["unpriced", "Precio por definir"],
    ["unpaid", "Sin pagos"],
    ["partial", "Pago parcial"],
    ["paid", "Pagado"],
    ["overpaid", "Sobrepago"],
  ] as const)("renders the %s payment state", (status, label) => {
    const html = renderToStaticMarkup(<PaymentSummaryCard summary={summary({ paymentStatus: status })} error={null} />);
    expect(html).toContain(label);
  });

  it("keeps an undefined total distinct from a zero balance", () => {
    const html = renderToStaticMarkup(
      <PaymentSummaryCard summary={summary({ paymentStatus: "unpriced", total: null, balance: null, paidAmount: 50_000, overpayment: 50_000 })} error={null} />,
    );
    expect(html).toContain("Total acordado");
    expect(html).toContain("Por definir");
    expect(html).toContain("Puedes registrar pagos mientras el precio está por definir");
    expect(html).not.toContain("Sobrepago</dt>");
  });
});

describe("payment summary formatting", () => {
  it("formats COP without decimal places", () => {
    expect(formatCopAmount(125_000)).toContain("125.000");
    expect(formatCopAmount(null)).toBe("Por definir");
  });

  it("exposes stable status labels for the form and future history", () => {
    expect(paymentStatusLabel("partial")).toBe("Pago parcial");
  });
});
