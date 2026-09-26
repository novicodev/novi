import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import RequestPage from "./page";

describe("RequestPage", () => {
  it("renders the public advisory request without creating a project", async () => {
    const page = await RequestPage({});
    const html = renderToStaticMarkup(page);

    expect(html).not.toContain('data-testid="wizard-shell"');
    expect(html).toContain('name="contactValue"');
    expect(html).toContain("Enviar solicitud");
  });

  it("resolves a selected portfolio design from the query", async () => {
    const page = await RequestPage({
      searchParams: Promise.resolve({ design: "vino-editorial" }),
    });
    const html = renderToStaticMarkup(page);

    expect(html).toContain("Diseño elegido");
    expect(html).toContain("Vino editorial");
  });

  it("keeps a validated family variant visible when the design CTA opens the request", async () => {
    const page = await RequestPage({
      searchParams: Promise.resolve({ design: "jardin-encantado", variant: "atardecer" }),
    });
    const html = renderToStaticMarkup(page);

    expect(html).toContain("Jardín encantado · Atardecer");
    expect(html).toContain('name="designSlug"');
    expect(html).toContain('value="jardin-encantado"');
  });

  it("ignores an unknown variant when resolving a selected design", async () => {
    const page = await RequestPage({
      searchParams: Promise.resolve({ design: "jardin-encantado", variant: "unknown" }),
    });
    const html = renderToStaticMarkup(page);

    expect(html).toContain("Jardín encantado");
    expect(html).not.toContain("Atardecer");
  });
});
