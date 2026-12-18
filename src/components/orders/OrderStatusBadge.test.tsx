import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OrderStatusBadge } from "./OrderStatusBadge";

describe("OrderStatusBadge", () => {
  it("renders the single visible status label", () => {
    const html = renderToStaticMarkup(
      <OrderStatusBadge status={{ status: "pending_payment", label: "Pendiente de pago", hasUnpublishedChanges: false }} />,
    );
    expect(html).toContain("Pendiente de pago");
    expect(html).toContain('data-order-status="pending_payment"');
    expect(html).not.toContain("Cambios sin publicar");
  });

  it("adds the Cambios sin publicar badge next to Publicada", () => {
    const html = renderToStaticMarkup(
      <OrderStatusBadge status={{ status: "published", label: "Publicada", hasUnpublishedChanges: true }} />,
    );
    expect(html).toContain("Publicada");
    expect(html).toContain("Cambios sin publicar");
  });

  it("renders nothing when the status cannot be derived", () => {
    expect(renderToStaticMarkup(<OrderStatusBadge status={null} />)).toBe("");
  });
});
