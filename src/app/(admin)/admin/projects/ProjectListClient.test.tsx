import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ProjectPaymentSummary } from "@/lib/payments/types";
import { formatCompactCOP, ProjectListClient, type ProjectCard } from "./ProjectListClient";

const projectId = "11111111-1111-4111-8111-111111111111";

function summary(overrides: Partial<Record<keyof ProjectPaymentSummary, unknown>> = {}): ProjectPaymentSummary {
  return {
    currency: "COP",
    paymentStatus: "partial",
    total: 169_000,
    balance: 84_000,
    paidAmount: 85_000,
    overpayment: 0,
    refundedAmount: 0,
    ...overrides,
  } as ProjectPaymentSummary;
}

function project(overrides: Partial<ProjectCard> = {}): ProjectCard {
  return {
    id: projectId,
    slug: "evento-demo",
    status: "in_progress",
    updated_at: "2026-09-11T10:00:00Z",
    customerName: "Cliente Demo",
    packageName: "Paquete esencial",
    agreedTotal: 169_000,
    templateName: "Clásica",
    eventStatus: "draft",
    onboardingStatus: null,
    onboardingLastUsedAt: null,
    lastActivityAt: null,
    lastActivityType: null,
    paymentSummary: summary(),
    orderStatus: null,
    ...overrides,
  };
}

describe("project financial signal", () => {
  it.each([
    ["unpriced", "Por definir"],
    ["unpaid", "Sin pago"],
    ["partial", "Parcial"],
    ["paid", "Pagado"],
    ["overpaid", "Sobrepago"],
  ] as const)("maps %s to its compact badge", (paymentStatus, label) => {
    const html = renderToStaticMarkup(
      <ProjectListClient
        projects={[
          project({
            agreedTotal: paymentStatus === "unpriced" ? null : 169_000,
            paymentSummary: summary({
              paymentStatus,
              total: paymentStatus === "unpriced" ? null : 169_000,
              balance: paymentStatus === "unpriced" ? null : 0,
              paidAmount: paymentStatus === "unpaid" ? 0 : paymentStatus === "overpaid" ? 180_000 : 169_000,
              overpayment: paymentStatus === "overpaid" ? 11_000 : paymentStatus === "unpriced" ? 25_000 : 0,
            }),
          }),
        ]}
        financialSummaryError={null}
      />,
    );

    expect(html).toContain(label);
    if (paymentStatus === "unpriced") expect(html).not.toContain("Sobrepago:");
  });

  it("keeps the operational status separate and preserves full values behind the compact format", () => {
    const html = renderToStaticMarkup(
      <ProjectListClient projects={[project()]} financialSummaryError={null} />,
    );

    expect(html).toContain("En diseño");
    expect(html).toContain("Parcial");
    expect(html).toContain("$85k / $169k");
    expect(html).toContain("Pagado");
    expect(html).toContain("169.000");
  });

  it("shows explicit unavailable data instead of inventing a financial value", () => {
    const html = renderToStaticMarkup(
      <ProjectListClient projects={[project({ paymentSummary: null })]} financialSummaryError="DB error" />,
    );

    expect(html).toContain("La señal financiera no está disponible");
    expect(html).toContain("No disponible");
    expect(html).not.toContain("/ $169k");
  });

  it("uses an explicit total placeholder for unpriced projects", () => {
    expect(formatCompactCOP(null)).toBe("Total por definir");
    expect(formatCompactCOP(1_250)).toBe("$1,3k");
  });
});

describe("project row derived order status", () => {
  it("shows the single derived status on each row", () => {
    const html = renderToStaticMarkup(
      <ProjectListClient
        projects={[
          project({ orderStatus: { status: "in_design", label: "En diseño", hasUnpublishedChanges: false } }),
          project({
            id: "22222222-2222-4222-8222-222222222222",
            orderStatus: { status: "published", label: "Publicada", hasUnpublishedChanges: true },
          }),
        ]}
        financialSummaryError={null}
      />,
    );
    expect(html).toContain('data-order-status="in_design"');
    expect(html).toContain('data-order-status="published"');
    expect(html).toContain("Cambios sin publicar");
  });
});

describe("order list filtered by single status (#378)", () => {
  const rows = [
    project({ customerName: "Cliente Pago", orderStatus: { status: "pending_payment", label: "Pendiente de pago", hasUnpublishedChanges: false } }),
    project({ id: "33333333-3333-4333-8333-333333333333", customerName: "Cliente Diseño", orderStatus: { status: "in_design", label: "En diseño", hasUnpublishedChanges: false } }),
  ];

  it("offers one filter per single order status instead of project phases", () => {
    const html = renderToStaticMarkup(<ProjectListClient projects={rows} financialSummaryError={null} />);
    for (const label of ["Todos", "Pendiente de pago", "Recopilando datos", "En diseño", "En revisión", "Publicada", "Cancelado"]) {
      expect(html).toContain(`>${label}</button>`);
    }
    expect(html).not.toContain(">Listo</button>");
    expect(html).not.toContain(">Aprobado</button>");
    expect(html).toContain("2 pedidos");
  });

  it("opens pre-filtered on the dashboard's status", () => {
    const html = renderToStaticMarkup(<ProjectListClient projects={rows} initialStatus="in_design" financialSummaryError={null} />);
    expect(html).toContain("Cliente Diseño");
    expect(html).not.toContain("Cliente Pago");
    expect(html).toContain("1 pedido<");
  });
});
