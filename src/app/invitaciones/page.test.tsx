import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import PortfolioPage, { metadata } from "./page";
import { availablePortfolioDemos, designCode } from "@/lib/portfolio/catalog";
import { BASE_INVITATION } from "@/lib/commercial/pricing";
import { motionPreview } from "@/lib/portfolio/collections";
import { madeToOrderDesigns } from "@/lib/portfolio/madeToOrder";
import { formatAddonPrice } from "@/lib/commercial/addons";
import type { ConfigurationQuery } from "@/lib/commercial/configuration";

async function render(evento?: string | string[], query: ConfigurationQuery = {}) {
  return renderToStaticMarkup(await PortfolioPage({ searchParams: Promise.resolve({ evento, ...query }) }));
}
const xv = availablePortfolioDemos.filter((family) => family.catalogEventType === "xv"), weddings = availablePortfolioDemos.filter((family) => family.catalogEventType === "boda");
const collection = xv.filter((family) => family.collection), classics = xv.filter((family) => !family.collection);
const codesOf = (html: string) => cardsOf(html).map((card) => card.match(/N°\d\d/)?.[0]);
/** The filters of one row: its texts, and which one is chosen. */
const filtersOf = (html: string, name: string) => [...(html.match(new RegExp(`<nav aria-label="${name}"[\\s\\S]*?</nav>`))?.[0] ?? "").matchAll(/<a([^>]*)>([\s\S]*?)<\/a>/g)]
  .map(([, attributes, text]) => ({ text: text.replace(/<[^>]*>/g, ""), href: attributes.match(/href="([^"]*)"/)?.[1].replaceAll("&amp;", "&"), current: attributes.includes('aria-current="page"') }));
const cardsOf = (html: string) => html.match(/<article\b[\s\S]*?<\/article>/g) ?? [];

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "573000000000"));
afterEach(() => vi.unstubAllEnvs());

describe("PortfolioPage", () => {
  it("opens on the first celebration, with demo and request links on every available demo", async () => {
    const html = await render(), cards = cardsOf(html);
    expect(cards).toHaveLength(xv.length);
    [...collection, ...classics].forEach((family, index) => {
      expect(cards[index]).toContain(designCode(family));
      expect(cards[index]).toContain(`href="${family.demoRoute}"`);
      expect(cards[index]).toContain(`href="/invitaciones/${family.slug}/configurar?variant=${family.primaryVariant}&amp;eventType=${family.catalogEventType}"`);
      expect(cards[index]).toContain(family.alt);
      expect(cards[index].includes(family.description)).toBe(Boolean(family.collection));
    });
    expect(html).toContain(">XV años</h2>");
    expect(html).not.toContain(">Bodas</h2>");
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
    expect(inside.match(/<video/g)).toHaveLength(collection.length);
    expect(inside).not.toMatch(/autoplay/i);
    expect(inside.match(/preload="none"/g)).toHaveLength(collection.length);
    expect(after).not.toContain("<video");
  });

  it("shows the wedding designs with what moves in them, before the one made to order", async () => {
    const html = await render("boda"), cards = cardsOf(html);
    expect(html).toContain("Bodas: 3 diseños");
    expect(html).toContain("Invitaciones <em>en movimiento</em>");
    expect(html).toContain("la tarjeta se guarda en su sobre");
    // Nothing here is a classic, and thread and glass belong to the XV designs.
    expect(html).not.toMatch(/clásicos|El hilo se cose/);
    expect(html.match(/Desde <strong>\$79\.900/g)).toHaveLength(1);
    expect(weddings.map(({ slug }) => slug)).toEqual(["olivo", "azahar"]);
    weddings.forEach((family, index) => {
      expect(cards[index]).toContain(`href="${family.demoRoute}"`);
      expect(cards[index]).toContain(`href="/invitaciones/${family.slug}/configurar?variant=${family.primaryVariant}&amp;eventType=boda"`);
      for (const file of Object.values(motionPreview(family))) expect(existsSync(join(process.cwd(), "public", file)), file).toBe(true);
    });
    expect(cards.at(-1)).toContain("N°11");
  });

  it("gives each section of the page its own name", async () => {
    const ids = [...(await render()).matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("offers weddings made to order through WhatsApp only", async () => {
    const wedding = cardsOf(await render("boda")).at(-1)!;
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

describe("catalog filters", () => {
  const boda = [...weddings, ...madeToOrderDesigns.filter((design) => design.catalogEventType === "boda")];

  it("offers only the celebrations with designs, with how many each one has", async () => {
    expect(filtersOf(await render("boda"), "Filtrar por celebración")).toEqual([
      { text: `XV años ${xv.length}`, href: "/invitaciones?evento=xv", current: false },
      { text: `Bodas ${boda.length}`, href: "/invitaciones?evento=boda", current: true },
    ]);
  });

  it("offers the lines of a celebration with the price each one starts at", async () => {
    const html = await render("xv");
    expect(filtersOf(html, "Filtrar por línea")).toEqual([
      { text: "Todas", href: "/invitaciones?evento=xv", current: true },
      { text: "En movimiento desde $79.900", href: "/invitaciones?evento=xv&linea=en-movimiento", current: false },
      { text: "Clásicas desde $59.900", href: "/invitaciones?evento=xv&linea=clasicas", current: false },
    ]);
    expect(html).toContain(`XV años: ${xv.length} diseños`);
  });

  it.each([["en-movimiento", collection, "En movimiento"], ["clasicas", classics, "Clásicas"]] as const)("shows only the line %s", async (linea, designs, label) => {
    const html = await render("xv", { linea });
    expect(codesOf(html)).toEqual(designs.map(designCode));
    expect(html).toContain(`XV años, ${label}: ${designs.length} diseños`);
    expect(filtersOf(html, "Filtrar por línea").filter(({ current }) => current).map(({ href }) => href)).toEqual([`/invitaciones?evento=xv&linea=${linea}`]);
  });

  it("does not offer lines where the celebration has only one, nor hides designs for asking one", async () => {
    const html = await render("boda", { linea: "clasicas" });
    expect(filtersOf(html, "Filtrar por línea")).toEqual([]);
    expect(codesOf(html)).toEqual(boda.map(designCode));
  });

  it.each(["unknown", "", ["xv", "boda"]])("resolves invalid or repeated queries to the first celebration: %j", async (query) => {
    expect(await render(query)).toBe(await render());
    expect(await render("xv", { linea: query })).toBe(await render("xv"));
  });

  it("opens on the celebration of the invitation whose signature was followed", async () => {
    const visit = (design: string, evento?: string) => render(evento, { utm_source: "invitacion", utm_medium: "firma", utm_content: design });
    expect(await visit("olivo")).toBe(await render("boda"));
    expect(await visit("vitral")).toBe(await render("xv"));
    expect(await visit("unknown")).toBe(await render());
    expect(await visit("olivo", "xv")).toBe(await render("xv"));
  });

  it.each([["first-communion", "Primera Comunión"], ["cumpleanos", "Cumpleaños"]])("explains the empty %s category and keeps the others at hand", async (id, label) => {
    const html = await render(id);
    expect(html).toContain(`${label}: 0 diseños`);
    expect(html).toContain("Todavía no hay diseños disponibles para esta celebración.");
    expect(filtersOf(html, "Filtrar por celebración").map(({ current }) => current)).toEqual([false, false]);
    expect(cardsOf(html)).toHaveLength(0);
  });
});
