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
});
