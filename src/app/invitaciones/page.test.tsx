import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import PortfolioPage, { metadata } from "./page";
import { availablePortfolioDemos } from "@/lib/portfolio/catalog";

describe("PortfolioPage", () => {
  it("renders one card per available demo with direct demo and request links", () => {
    const html = renderToStaticMarkup(<PortfolioPage />);
    const cards = html.match(/<article\b[\s\S]*?<\/article>/g) ?? [];
    expect(cards).toHaveLength(5);
    expect(cards.map((card) => card.match(/<h2[^>]*>([^<]+)<\/h2>/)?.[1])).toEqual([
      "Verde", "Rosa", "Azul", "Vino", "Morado",
    ]);
    cards.forEach((card, index) => {
      expect(card).toContain(`href="${availablePortfolioDemos[index].demoRoute}"`);
      expect(card).toContain(`href="/invitaciones/${availablePortfolioDemos[index].slug}/configurar?variant=`);
      expect((card.match(/<a\b/g) ?? [])).toHaveLength(2);
      expect(card).toContain("aspect-[4/5]");
      expect(card).toContain(availablePortfolioDemos[index].alt);
      expect(card).not.toContain(availablePortfolioDemos[index].description);
      expect(card).toContain(availablePortfolioDemos[index].eventType);
    });
    expect((html.match(/Ver demo/g) ?? [])).toHaveLength(6);
    expect(cards[0]).toContain("XV años");
    expect(cards[0]).not.toContain("Boda");
    expect(html).not.toContain("Tierra editorial");
    expect(html).not.toContain("Ritual dorado");
  });

  it("shows the First Communion demo in preparation without a request link", () => {
    const html = renderToStaticMarkup(<PortfolioPage />);
    const preparation = html.slice(html.indexOf('id="disenos-en-preparacion"'));

    expect(html).toContain("Un nuevo diseño para Primera Comunión.");
    expect(preparation).toContain("Luz de Gracia");
    expect(preparation).toContain("Primera Comunión");
    expect(preparation).toContain('href="/invitaciones/luz-de-gracia/demo"');
    expect(preparation).toContain("Solicitudes disponibles próximamente.");
    expect(preparation).not.toContain("/configurar?");
    expect(preparation).not.toContain("Elegir diseño");
  });

  it("keeps variants and tags out of the catalog cards", () => {
    const html = renderToStaticMarkup(<PortfolioPage />);
    expect(html).not.toContain("estilos");
    expect(html).not.toContain("VARIANTE");
    expect(html).not.toContain("NATURAL · MÁGICA");
  });

  it("keeps catalog metadata and Open Graph", () => {
    expect(metadata.title).toBe("Diseños de invitación — Novi");
    expect(metadata.openGraph?.title).toBe(metadata.title);
    expect(metadata.openGraph?.description).toBe(metadata.description);
  });

  it("explains the simple demo-first flow", () => {
    const html = renderToStaticMarkup(<PortfolioPage />);

    expect(html).toContain("Mira cada demo y elige la que más te guste");
    expect(html).toContain("Adaptamos la paleta de colores, los datos, las fotos y los textos");
    expect(html).not.toContain("Cuéntanos tu idea");
  });
});
