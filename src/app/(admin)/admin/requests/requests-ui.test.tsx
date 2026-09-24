import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RequestActions } from "./RequestActions";

describe("admin requests UI contract", () => {
  it("exposes status, internal note, and qualified request conversion", () => {
    const html = renderToStaticMarkup(<RequestActions id="r1" status="qualified" />);
    expect(html).toContain("Estado de la solicitud");
    expect(html).toContain("Nota interna");
    expect(html).toContain("Crear proyecto");
    expect(html).toContain("Nombre del evento");
    expect(html).toContain("Paso 1 de 2");
    expect(html).not.toContain("Elige un estilo");
    expect(html).not.toContain("Asociar evento existente");
    expect(html).not.toContain("draft_config");
  });
});
