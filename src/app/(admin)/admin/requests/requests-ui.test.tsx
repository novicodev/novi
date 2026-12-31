import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { historicalQuote as buildRequestQuote } from "@/../tests/helpers/commercial-fixtures";
import { RequestActions } from "./RequestActions";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const show = (props: Partial<Parameters<typeof RequestActions>[0]> = {}) => renderToStaticMarkup(<RequestActions id="r1" status="qualified" contactName="Laura Gómez" expectedUpdatedAt="2026-10-01T00:00:00Z" {...props} />);

describe("admin requests UI contract", () => {
  it("exposes the order review next to the request's status and notes", () => {
    const html = show();
    expect(html).toContain("Estado de la solicitud");
    expect(html).toContain("Nota interna");
    expect(html).toContain("Confirmar pedido");
    expect(html).toContain("Nombre del evento");
    expect(html).toContain("Pago para empezar");
    expect(html).toContain('aria-label="Solicitud"');
    expect(html).toContain('aria-label="Pedido"');
    expect(html).not.toContain("Asociar evento existente");
    expect(html).not.toContain("draft_config");
  });
  it.each(["new", "contacted", "qualified"])("lets an order be confirmed from a request that is %s", (status) => {
    const html = show({ status, catalogDesignId: "vitral" });
    // Never disabled in silence: pressing it says what is missing.
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Confirmar pedido/);
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Confirmar pedido/);
  });
  it("does not offer an order for a rejected request", () => {
    const html = show({ status: "rejected" });
    expect(html).not.toContain("Confirmar pedido");
    expect(html).toContain("está descartada");
  });
  it("preselects requested addons and shows their canonical total and commercial names", () => {
    const html = show({ contactName: "XV Alma", catalogDesignId: "cielo-floral", requestedAddons: ["novi-rsvp"] });
    // The contact is not the event: neither the name nor the address may default to it.
    expect(html).not.toContain('value="XV Alma"');
    expect(html).not.toContain("invitanovi.com/xv-alma");
    expect(html).toContain('checked=""');
    expect(html).toContain("Lo pidió");
    expect(html).toContain("Gestión de invitados");
    expect(html).toContain("$89.800");
    expect(html).toContain("Reemplaza la confirmación por WhatsApp");
    expect(html).toContain("Ajustar precio");
    expect(html).not.toContain("RSVP Novi /");
    expect(html).not.toContain("Precio acordado");
  });
  it("shows the total once and names the four ways to start", () => {
    const html = show({ quote: buildRequestQuote("vitral", "vidriera", ["music", "photo-gallery"]) });
    expect(html.match(/<span>Total<\/span>/g)).toHaveLength(1);
    for (const label of ["Todo", "La mitad", "Otro valor", "Sin pago"]) expect(html).toContain(`>${label}</span>`);
    expect(html).toContain("$52.350");
  });
  it("proposes where the design is built and says which extras it does not have", () => {
    const vitral = show({ quote: buildRequestQuote("vitral", "vidriera", ["music"]) });
    expect(vitral).toContain("Se arma en Novi");
    expect(vitral).toContain("No disponible con Vitral: Sobre animado.");
    expect(show({ quote: buildRequestQuote("cielo-floral", "cielo-luminoso", ["music"]) })).toContain("Se arma a mano");
  });
  it("asks what to do with a requested extra that Novi cannot build yet", () => {
    const html = show({ quote: buildRequestQuote("vino-editorial", "vino-tipografico", ["music"]) });
    expect(html).toContain("Pidió Música, pero Moño rosa todavía no tiene ese extra en Novi.");
    expect(html).toContain("Quitar Música");
    expect(html).toContain("Armar todo a mano");
  });
  it("initializes the single order selection from saved evidence even when legacy fields differ", () => {
    const html = show({ catalogDesignId: "vino-editorial", requestedAddons: ["novi-rsvp"], quote: buildRequestQuote("cielo-floral", "cielo-luminoso", ["music"]) });
    expect(html).toContain("N°08 Cielo floral");
    expect(html).not.toContain("Moño rosa");
    expect(html).toContain("$69.800");
    expect(html).not.toContain("$89.800");
  });
  it("prices each design by its collection and honors a request quoted before the change only with a reason", () => {
    const current = buildRequestQuote("vitral", "vidriera", []);
    expect(show({ quote: current })).toContain("$79.900");
    expect(show({ quote: current })).not.toContain("Cuando pidió");
    const before = show({ quote: { ...current, base: { ...current.base, price: 59900 }, total: 59900 } });
    expect(before).toContain("Cuando pidió, el total era $59.900.");
    expect(before).toContain('value="59.900"');
    expect(before).toContain("Motivo del ajuste");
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
