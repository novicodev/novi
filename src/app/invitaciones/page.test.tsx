import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import PortfolioPage, { metadata } from "./page";
import { availablePortfolioDemos } from "@/lib/portfolio/catalog";
import { BASE_INVITATION } from "@/lib/commercial/pricing";
import { formatAddonPrice } from "@/lib/commercial/addons";

async function render(evento?: string | string[]) {
  return renderToStaticMarkup(await PortfolioPage({ searchParams: Promise.resolve({ evento }) }));
}
const cardsOf = (html: string) => html.match(/<article\b[\s\S]*?<\/article>/g) ?? [];

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "573000000000"));
afterEach(() => vi.unstubAllEnvs());

describe("PortfolioPage", () => {
  it("groups designs by event, with demo and request links on every available demo", async () => {
    const html = await render();
    const cards = cardsOf(html);
    expect(cards.map((card) => card.match(/<h3[^>]*>([^<]+)/)?.[1])).toEqual([
      "N°10", "N°01", "N°02", "N°03", "N°05", "N°08", "N°12", "N°13", "N°14", "N°15", "N°11",
    ]);
    availablePortfolioDemos.forEach((family, index) => {
      expect(cards[index]).toContain(`href="${family.demoRoute}"`);
      expect(cards[index]).toContain(`href="/invitaciones/${family.slug}/configurar?variant=${family.primaryVariant}&amp;eventType=xv"`);
      expect(cards[index]).toContain(family.alt);
      expect(cards[index]).not.toContain(family.description);
    });
    expect(html.indexOf(">XV años</h2>")).toBeLessThan(html.indexOf(">Bodas</h2>"));
    expect(html).not.toContain("Tierra editorial");
    expect(html).not.toContain("Ritual dorado");
  });

  it("offers weddings made to order through WhatsApp only", async () => {
    const [wedding] = cardsOf(await render("boda"));
    expect(wedding).toContain(`Desde <strong>${formatAddonPrice(BASE_INVITATION.price)}</strong> COP`);
    expect(wedding).toContain("https://wa.me/573000000000?text=");
    expect(wedding).not.toContain("/configurar");
    expect(wedding).not.toContain("/demo");
  });

  it("keeps catalog metadata and Open Graph", () => {
    expect(metadata.title).toBe("Diseños de invitación — Novi");
    expect(metadata.openGraph).toMatchObject({ title: metadata.title, description: metadata.description, images: ["/brand/og.png"] });
  });
});

describe("celebration URL filters", () => {
  it("renders real links for events with designs and marks the active one", async () => {
    const html = await render("xv");
    expect(html).toContain('aria-label="Filtrar por celebración"');
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/invitaciones\?evento=xv"/);
    expect(html).toContain('href="/invitaciones?evento=boda"');
    expect(html).not.toContain('href="/invitaciones?evento=cumpleanos"');
    expect(html).not.toContain('href="/invitaciones?evento=first-communion"');
    expect(html).toContain("XV años: 10 diseños");
    expect(cardsOf(html)).toHaveLength(10);
  });

  it.each(["unknown", "", ["xv", "boda"]])("resolves invalid or repeated queries to Todos: %j", async (query) => {
    expect(await render(query)).toBe(await render());
  });

  it.each([["first-communion", "Primera Comunión"], ["cumpleanos", "Cumpleaños"]])("explains the empty %s category and provides Todos", async (id, label) => {
    const html = await render(id);
    expect(html).toContain(`${label}: 0 diseños`);
    expect(html).toContain("Todavía no hay diseños disponibles para esta celebración.");
    expect(html).toContain('href="/invitaciones"');
    expect(cardsOf(html)).toHaveLength(0);
  });
});
