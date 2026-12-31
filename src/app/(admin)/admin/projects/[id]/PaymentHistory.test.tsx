import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { vi } from "vitest";
import type { ProjectPayment } from "@/lib/payments/types";
import { PaymentHistory } from "./PaymentHistory";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/actions/payment-links", () => ({ markGatewayPaymentRefunded: vi.fn() }));

const projectId = "11111111-1111-4111-8111-111111111111";

function payment(overrides: Partial<ProjectPayment> = {}): ProjectPayment {
  return {
    id: "22222222-2222-4222-8222-222222222222",
    projectId,
    amount: 125000,
    paymentType: "deposit",
    method: "nequi",
    status: "confirmed",
    paidAt: "2026-09-10T15:30:00Z",
    reference: "NEQ-001",
    notes: "Pago recibido",
    source: "manual",
    receiptAssetId: "33333333-3333-4333-8333-333333333333",
    createdByUserId: "44444444-4444-4444-8444-444444444444",
    revision: 0,
    createdAt: "2026-09-10T15:31:00Z",
    ...overrides,
  };
}

describe("PaymentHistory", () => {
  it("renders identical payment dates across server and browser ICU spacing", () => {
    const formatter = vi.spyOn(Date.prototype, "toLocaleString");
    try {
      formatter.mockReturnValueOnce("07 de nov de 2026, 06:09 p.\u00a0m.");
      const server = renderToStaticMarkup(<PaymentHistory projectId={projectId} payments={[payment()]} error={null} />);
      formatter.mockReturnValueOnce("07 de nov de 2026, 06:09 p. m.");
      const browser = renderToStaticMarkup(<PaymentHistory projectId={projectId} payments={[payment()]} error={null} />);
      expect(server).toBe(browser);
    } finally {
      formatter.mockRestore();
    }
  });

  it("renders an explicit empty state", () => {
    const html = renderToStaticMarkup(<PaymentHistory projectId={projectId} payments={[]} error={null} />);

    expect(html).toContain("Aún no hay pagos registrados en este proyecto.");
  });

  it("renders labels, optional metadata, and the opaque receipt link", () => {
    const html = renderToStaticMarkup(<PaymentHistory projectId={projectId} payments={[payment()]} error={null} />);

    expect(html).toContain("Anticipo");
    expect(html).toContain("Confirmado");
    expect(html).toContain("Nequi");
    expect(html).toContain("NEQ-001");
    expect(html).toContain("Pago recibido");
    expect(html).toContain("Por admin");
    expect(html).toContain(`/admin/projects/${projectId}/payments/${payment().id}/receipt`);
    expect(html).not.toContain("storage_path");
    expect(html).toContain("Corregir pago");
  });

  it("renders every status label and omits a receipt action when no asset exists", () => {
    const statuses: ProjectPayment["status"][] = ["pending", "confirmed", "rejected", "refunded"];
    const html = renderToStaticMarkup(
      <PaymentHistory
        projectId={projectId}
        payments={statuses.map((status, index) =>
          payment({
            id: `${index + 5}2222222-2222-4222-8222-222222222222`,
            status,
            receiptAssetId: null,
            reference: null,
            notes: null,
            createdByUserId: null,
          }),
        )}
        error={null}
      />,
    );

    expect(html).toContain("Pendiente");
    expect(html).toContain("Confirmado");
    expect(html).toContain("Rechazado");
    expect(html).toContain("Reembolsado");
    expect(html).toContain("Por sistema");
    expect(html).not.toContain("Ver comprobante");
  });

  it("offers to mark a confirmed Wompi payment as refunded, and never to edit it", () => {
    const html = (over: Partial<ProjectPayment>) => renderToStaticMarkup(<PaymentHistory projectId={projectId} error={null} payments={[payment({ source: "gateway", method: "pse", receiptAssetId: null, createdByUserId: null, ...over })]} />);
    expect(html({})).toContain("PSE con Wompi");
    expect(html({})).toContain("Marcar devuelto");
    expect(html({})).not.toContain("Corregir pago");
    expect(html({ status: "refunded" })).not.toContain("Marcar devuelto");
  });
});

vi.mock("@/lib/analytics/capi-immediate", () => ({ scheduleCapiPurchase: vi.fn() }));
