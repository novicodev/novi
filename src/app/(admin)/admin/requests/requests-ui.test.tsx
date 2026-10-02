import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RequestActions } from "./RequestActions";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("admin requests UI contract", () => {
  it("exposes status, internal note, and qualified request conversion", () => {
    const html = renderToStaticMarkup(<RequestActions id="r1" status="qualified" expectedUpdatedAt="2026-10-01T00:00:00Z" />);
    expect(html).toContain("Estado de la solicitud");
    expect(html).toContain("Nota interna");
    expect(html).toContain("Confirmar pedido");
    expect(html).toContain("Nombre del evento");
    expect(html).toContain("Pago para iniciar");
    expect(html).not.toContain("Elige un estilo");
    expect(html).not.toContain("Asociar evento existente");
    expect(html).not.toContain("draft_config");
  });
  it("preselects requested addons and shows their canonical total and commercial names", () => {
    const html = renderToStaticMarkup(<RequestActions id="r1" status="qualified" contactName="XV Alma" catalogDesignId="cielo-floral" requestedAddons={["novi-rsvp"]} expectedUpdatedAt="2026-10-01T00:00:00Z" />);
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
});
