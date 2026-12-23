import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import LandingPage from "./page";

describe("commercial landing journey", () => {
  const html = renderToStaticMarkup(<LandingPage />);
  it("leads the hero to the catalog and never to internal routes", () => {
    const hero = html.slice(html.indexOf('id="landing-title"'), html.indexOf('id="includes-title"'));
    expect(hero).toContain('href="/invitaciones"');
    expect(html).not.toContain('href="/request"');
    expect(html).not.toContain('href="/admin');
  });
  it("provides seven native FAQs and makes unsettled policies explicit", () => {
    expect(html.match(/<details>/g)).toHaveLength(7);
    expect(html).toContain("El plazo de entrega está por confirmar");
    expect(html).toContain("rondas de revisión");
    expect(html).toContain("en lugar de recibirlas una por una en WhatsApp");
  });
  it("shows product and pricing before the FAQ", () => {
    const ids = ["landing-title", "includes-title", "extras-title", "faq-title", "closing-title"];
    let previous = -1;
    for (const id of ids) {
      const position = html.indexOf(`id="${id}"`);
      expect(position).toBeGreaterThan(previous);
      previous = position;
    }
  });
});
