import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import PortfolioPage, { metadata } from "./page";
import { availablePortfolioDemos } from "@/lib/portfolio/catalog";
import { BASE_INVITATION } from "@/lib/commercial/pricing";
import { motionPreview } from "@/lib/portfolio/collections";
import { formatAddonPrice } from "@/lib/commercial/addons";

async function render(evento?: string | string[]) {
  return renderToStaticMarkup(await PortfolioPage({ searchParams: Promise.resolve({ evento }) }));
}
const xv = availablePortfolioDemos.filter((family) => family.catalogEventType === "xv"), olivo = availablePortfolioDemos.find(({ slug }) => slug === "olivo")!;
const collection = xv.filter((family) => family.collection), classics = xv.filter((family) => !family.collection);
const cardsOf = (html: string) => html.match(/<article\b[\s\S]*?<\/article>/g) ?? [];

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "573000000000"));
afterEach(() => vi.unstubAllEnvs());

describe("PortfolioPage", () => {
  it("groups designs by event, with demo and request links on every available demo", async () => {
    const html = await render();
    const cards = cardsOf(html);
    expect(cards.map((card) => card.match(/N°\d\d/)?.[0])).toEqual([
      "N°12", "N°13", "N°14", "N°15", "N°10", "N°01", "N°02", "N°03", "N°05", "N°08", "N°16", "N°11",
    ]);
    [...collection, ...classics, olivo].forEach((family, index) => {
      expect(cards[index]).toContain(`href="${family.demoRoute}"`);
      expect(cards[index]).toContain(`href="/invitaciones/${family.slug}/configurar?variant=${family.primaryVariant}&amp;eventType=${family.catalogEventType}"`);
      expect(cards[index]).toContain(family.alt);
      expect(cards[index].includes(family.description)).toBe(Boolean(family.collection));
    });
    expect(html.indexOf(">XV años</h2>")).toBeLessThan(html.indexOf(">Bodas</h2>"));
    expect(html).not.toContain("Tierra editorial");
    expect(html).not.toContain("Ritual dorado");
  });

  it("sets the collection in motion apart, first and with its own price", async () => {
    const html = await render("xv"), start = html.indexOf("Invitaciones <em>en movimiento</em>"), rest = html.indexOf("Diseños <em>clásicos</em>");
    expect(start).toBeGreaterThan(0);
    const inside = html.slice(start, rest), after = html.slice(rest);
    expect(inside).toContain("Desde <strong>$79.900</strong> COP");
    expect(inside).not.toContain("$59.900");
    expect(after).toContain("Desde <strong>$59.900</strong> COP");
    for (const family of collection) {
      expect(inside).toContain(family.name);
      expect(after).not.toContain(family.name);
      for (const file of Object.values(motionPreview(family))) expect(existsSync(join(process.cwd(), "public", file)), file).toBe(true);
    }
    // Nothing plays or downloads by itself: `MotionPreview` starts each one when it is seen.
    expect(inside.match(/<video/g)).toHaveLength(4);
    expect(inside).not.toMatch(/autoplay/i);
    expect(inside.match(/preload="none"/g)).toHaveLength(4);
    expect(after).not.toContain("<video");
  });

  it("shows the first wedding design with what moves in it, before the one made to order", async () => {
    const html = await render("boda"), [design, madeToOrder] = cardsOf(html);
    expect(html).toContain("Bodas: 2 diseños");
    expect(html).toContain("Invitaciones <em>en movimiento</em>");
    expect(html).toContain("la tarjeta se guarda en su sobre");
    // Nothing here is a classic, and thread and glass belong to the XV designs.
    expect(html).not.toMatch(/clásicos|El hilo se cose/);
    expect(html.match(/Desde <strong>\$79\.900/g)).toHaveLength(1);
    expect(design).toContain('href="/invitaciones/olivo/demo"');
    expect(design).toContain('href="/invitaciones/olivo/configurar?variant=papeleria&amp;eventType=boda"');
    for (const file of Object.values(motionPreview(olivo))) expect(existsSync(join(process.cwd(), "public", file)), file).toBe(true);
    expect(madeToOrder).toContain("N°11");
  });

  it("gives each section of the page its own name", async () => {
    const ids = [...(await render()).matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("offers weddings made to order through WhatsApp only", async () => {
    const [, wedding] = cardsOf(await render("boda"));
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
