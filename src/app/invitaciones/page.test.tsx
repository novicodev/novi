import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import PortfolioPage, { metadata } from "./page";
import { availablePortfolioDemos } from "@/lib/portfolio/catalog";

describe("PortfolioPage", () => {
  it("renders one card per available demo with direct demo and request links", async () => {
    const html = renderToStaticMarkup(await PortfolioPage());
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

  it("shows the First Communion demo in preparation without a request link", async () => {
    const html = renderToStaticMarkup(await PortfolioPage());
    const preparation = html.slice(html.indexOf('id="disenos-en-preparacion"'));

    expect(html).toContain("Un nuevo diseño para Primera Comunión.");
    expect(preparation).toContain("Luz de Gracia");
    expect(preparation).toContain("Primera Comunión");
    expect(preparation).toContain('href="/invitaciones/luz-de-gracia/demo"');
    expect(preparation).toContain("Solicitudes disponibles próximamente.");
    expect(preparation).not.toContain("/configurar?");
    expect(preparation).not.toContain("Elegir diseño");
  });

  it("keeps variants and tags out of the catalog cards", async () => {
    const html = renderToStaticMarkup(await PortfolioPage());
    expect(html).not.toContain("estilos");
    expect(html).not.toContain("VARIANTE");
    expect(html).not.toContain("NATURAL · MÁGICA");
  });

  it("keeps catalog metadata and Open Graph", async () => {
    expect(metadata.title).toBe("Diseños de invitación — Novi");
    expect(metadata.openGraph?.title).toBe(metadata.title);
    expect(metadata.openGraph?.description).toBe(metadata.description);
  });

  it("explains the simple demo-first flow", async () => {
    const html = renderToStaticMarkup(await PortfolioPage());

    expect(html).toContain("Mira cada demo y elige la que más te guste");
    expect(html).toContain("Adaptamos la paleta de colores, los datos, las fotos y los textos");
    expect(html).not.toContain("Cuéntanos tu idea");
  });
});

describe("celebration URL filters", () => {
  async function render(evento?: string | string[]) {
    return renderToStaticMarkup(await PortfolioPage({ searchParams: Promise.resolve({ evento }) }));
  }

  it("renders real links and identifies the active category accessibly", async () => {
    const html = await render("xv");
    expect(html).toContain('aria-label="Filtrar por celebración"');
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/invitaciones\?evento=xv"/);
    expect(html).toContain('href="/invitaciones?evento=xv"');
    expect(html).toContain('href="/invitaciones?evento=first-communion"');
    expect(html).not.toContain('href="/invitaciones?evento=cumpleanos"');
    expect(html).toContain('role="status"');
    expect(html).not.toContain('href="/invitaciones?evento=boda"');
    expect(html).toContain("XV años: 5 diseños");
    expect((html.match(/<article\b/g) ?? [])).toHaveLength(5);
    expect(html).toContain('href="/invitaciones/jardin-encantado/configurar?variant=bosque-luminoso&amp;eventType=xv"');
    expect(html).not.toContain("/invitaciones/luz-de-gracia/demo");
  });

  it("preserves XV intent for the primary category and does not duplicate cards", async () => {
    const html = await render("xv");
    expect((html.match(/<article\b/g) ?? [])).toHaveLength(5);
    expect(html).toContain('href="/invitaciones/jardin-encantado/configurar?variant=bosque-luminoso&amp;eventType=xv"');
    expect(html).not.toContain("disenos-en-preparacion");
  });

  it("shows only the disabled preview for First Communion without commercial CTAs", async () => {
    const html = await render("first-communion");
    expect(html).toContain("Primera Comunión: 1 diseño");
    expect(html).toContain("Luz de Gracia");
    expect(html).toContain('href="/invitaciones/luz-de-gracia/demo"');
    expect(html).not.toContain("Elegir diseño");
    expect(html).not.toContain("/configurar?");
  });

  it.each(["unknown", "", ["xv", "boda"]])("resolves invalid or repeated queries to Todos: %j", async (query) => {
    expect(await render(query)).toBe(await render());
  });

  it.each([["boda", "Bodas"], ["cumpleanos", "Cumpleaños"]])("explains the empty %s category and provides Todos", async (id, label) => {
    const html = await render(id);
    expect(html).toContain(`${label}: 0 diseños`);
    expect(html).toContain("Todavía no hay diseños disponibles para esta celebración.");
    expect(html).toContain('href="/invitaciones"');
    expect(html).not.toContain("/configurar?");
  });
});
