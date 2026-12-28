import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { historicalQuote as buildRequestQuote } from "@/../tests/helpers/commercial-fixtures";
import { RequestActions } from "./RequestActions";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("admin requests UI contract", () => {
  it("exposes status, internal note, and qualified request conversion", () => {
    const html = renderToStaticMarkup(<RequestActions id="r1" status="qualified" expectedUpdatedAt="2026-10-01T00:00:00Z" />);
    expect(html).toContain("Estado de la solicitud");
    expect(html).toContain("Nota interna");
    expect(html).toContain("Confirmar pedido");
    expect(html).toContain("Nombre del evento");
    expect(html).toContain("Dirección de la invitación");
    expect(html).toContain("Si ya existe");
    expect(html).toContain("Pago para iniciar");
    expect(html).not.toContain("Elige un estilo");
    expect(html).not.toContain("Asociar evento existente");
    expect(html).not.toContain("draft_config");
  });
  it("preselects requested addons and shows their canonical total and commercial names", () => {
    const html = renderToStaticMarkup(<RequestActions id="r1" status="qualified" contactName="XV Alma" catalogDesignId="cielo-floral" requestedAddons={["novi-rsvp"]} expectedUpdatedAt="2026-10-01T00:00:00Z" />);
    // The contact is not the event: neither the name nor the address may default to it.
    expect(html).not.toContain('value="XV Alma"');
    expect(html).not.toContain('value="xv-alma"');
    expect(html).toContain("La solicitud la envió XV Alma.");
    expect(html).toContain('checked=""');
    expect(html).toContain("Gestión de invitados");
    expect(html).toContain("$89.800");
    expect(html).toContain("Reemplaza la confirmación por WhatsApp");
    expect(html).toContain("Ajustar precio");
    expect(html).toContain("Calificada");
    expect(html).not.toContain("RSVP Novi /");
    expect(html).not.toContain("Confirmo el alcance");
    expect(html).not.toContain("Guardado");
    expect(html).not.toContain("Precio acordado (COP)");
    expect(html).toContain('aria-labelledby="request-heading"');
    expect(html).toContain('aria-labelledby="order-heading"');
  });
  it("initializes the single order selection from saved evidence even when legacy fields differ", () => {
    const quote = buildRequestQuote("cielo-floral", "cielo-luminoso", ["music"]);
    const html = renderToStaticMarkup(<RequestActions id="r1" status="qualified" contactName="XV Alma" catalogDesignId="vino-editorial" requestedAddons={["novi-rsvp"]} quote={quote} expectedUpdatedAt="2026-10-01T00:00:00Z" />);
    expect(html).toContain('value="cielo-floral" selected=""');
    expect(html).toContain("$69.800");
    expect(html).not.toContain("$89.800");
  });
  it("prices each design by its collection and honors a request quoted before the change only with a reason", () => {
    const current = buildRequestQuote("vitral", "vidriera", []);
    const show = (quote: typeof current) => renderToStaticMarkup(<RequestActions id="r1" status="qualified" contactName="XV Alma" quote={quote} expectedUpdatedAt="2026-10-01T00:00:00Z" />);
    expect(show(current)).toContain("$79.900");
    expect(show(current)).not.toContain("El precio actual difiere");
    const before = show({ ...current, base: { ...current.base, price: 59900 }, total: 59900 });
    expect(before).toContain("El precio actual difiere");
    expect(before).toContain('value="59900"');
  });
  it("requires an explicit adjustment reason when honoring an older quoted price", () => {
    const quote = { ...buildRequestQuote("cielo-floral", "cielo-luminoso", []), total: 45000 };
    const html = renderToStaticMarkup(<RequestActions id="r1" status="qualified" contactName="XV Alma" quote={quote} expectedUpdatedAt="2026-10-01T00:00:00Z" />);
    expect(html).toContain('value="45000"');
    expect(html).toContain("Motivo del ajuste");
    expect(html).toContain("El precio actual difiere");
    expect(html).toMatch(/<button disabled=""[^>]*>Confirmar pedido/);
  });
});

describe("converted requests and unused statuses (#378)", () => {
  it("links a converted request to its order", () => {
    const html = renderToStaticMarkup(<RequestActions id="r1" status="converted" projectId="p-1" expectedUpdatedAt="2026-10-01T00:00:00Z" />);
    expect(html).toContain('href="/admin/projects/p-1"');
    expect(html).toContain("Abrir pedido");
    expect(html).not.toContain("Abrir proyecto");
  });

  it("no longer offers in-production or delivered, which no code writes", () => {
    const html = renderToStaticMarkup(<RequestActions id="r1" status="qualified" expectedUpdatedAt="2026-10-01T00:00:00Z" />);
    expect(html).not.toContain('value="in-production"');
    expect(html).not.toContain('value="delivered"');
    expect(html).toContain('value="converted"');
    expect(html).toContain('value="rejected"');
  });

  it("still names a legacy in-production status without offering it to others", () => {
    const html = renderToStaticMarkup(<RequestActions id="r1" status="in-production" projectId="p-1" expectedUpdatedAt="2026-10-01T00:00:00Z" />);
    expect(html).toContain('value="in-production"');
    expect(html).not.toContain('value="delivered"');
  });
});
