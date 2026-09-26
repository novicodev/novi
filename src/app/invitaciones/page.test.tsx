import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import PortfolioPage from "./page";

describe("PortfolioPage", () => {
  it("renders the commercial catalog and preserves design context", () => {
    const html = renderToStaticMarkup(<PortfolioPage />);

    expect(html).toContain("Elige una dirección que ya funciona");
    expect(html).toContain("Noche de gala");
    expect(html).toContain("Ver invitación");
    expect(html).toContain("Quiero este diseño");
    expect(html).toContain("/request?design=noche-de-gala");
  });

  it("sets expectations about compatible customization", () => {
    const html = renderToStaticMarkup(<PortfolioPage />);

    expect(html).toContain("información, fotos, textos y colores compatibles");
    expect(html).toContain("cambios de estructura se cotizan aparte");
  });
});
