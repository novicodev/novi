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
    expect(html).toContain("Anticipo requerido para activar");
    expect(html).not.toContain("Elige un estilo");
    expect(html).not.toContain("Asociar evento existente");
    expect(html).not.toContain("draft_config");
  });
});
