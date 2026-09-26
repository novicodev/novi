import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import PortfolioPage, { metadata } from "./page";
import { portfolioFamilies } from "@/lib/portfolio/catalog";

describe("PortfolioPage", () => {
  it("renders exactly six approved families in order with one exploration link each", () => {
    const html = renderToStaticMarkup(<PortfolioPage />);
    const cards = html.match(/<article\b[\s\S]*?<\/article>/g) ?? [];
    expect(cards).toHaveLength(6);
    expect(cards.map((card) => card.match(/<h2[^>]*>([^<]+)<\/h2>/)?.[1])).toEqual([
      "Jardín encantado", "Vino editorial", "Cielo de ensueño", "Tierra editorial", "Rosa ceremonial", "Ritual dorado",
    ]);
    cards.forEach((card, index) => {
      expect(card).toContain(`href="${portfolioFamilies[index].familyRoute}"`);
      expect((card.match(/<a\b/g) ?? [])).toHaveLength(1);
      expect(card).toContain("aspect-[4/5]");
      expect(card).toContain(portfolioFamilies[index].alt);
    });
    expect((html.match(/Explorar diseño/g) ?? [])).toHaveLength(6);
    expect(html).not.toContain("Quiero este diseño");
    expect(html).not.toContain("Demo en preparación");
    expect(html).not.toContain("Noche de gala");
  });

  it("shows style counts only for multi-variant families", () => {
    const html = renderToStaticMarkup(<PortfolioPage />);
    const cards = html.match(/<article\b[\s\S]*?<\/article>/g) ?? [];
    expect(cards.map((card) => card.match(/\b[23] estilos\b/)?.[0] ?? null)).toEqual([
      "2 estilos", null, "3 estilos", null, "3 estilos", null,
    ]);
    expect(html).not.toContain("1 estilo");
  });

  it("keeps catalog metadata and Open Graph", () => {
    expect(metadata.title).toBe("Diseños de invitación — Novi");
    expect(metadata.openGraph?.title).toBe(metadata.title);
    expect(metadata.openGraph?.description).toBe(metadata.description);
  });

  it("sets expectations about compatible customization", () => {
    const html = renderToStaticMarkup(<PortfolioPage />);

    expect(html).toContain("información, fotos, textos y colores compatibles");
    expect(html).toContain("cambios de estructura se cotizan aparte");
  });
});
