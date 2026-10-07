import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import LandingPage from "./page";

describe("commercial landing journey", () => {
  const html = renderToStaticMarkup(<LandingPage />);
  it("explains choosing, requesting, personalizing and sharing", () => {
    for (const text of ["Elige", "Personaliza", "Comparte", "envía la solicitud", "Tras confirmar el pedido"]) {
      expect(html).toContain(text);
    }
  });
  it("leads hero and closing to the catalog", () => {
    const hero = html.slice(html.indexOf('id="landing-title"'), html.indexOf('id="designs-title"'));
    const closing = html.slice(html.indexOf('id="closing-title"'));
    for (const section of [hero, closing]) expect(section).toContain('href="/invitaciones"');
    expect(html).not.toContain('href="/request"');
    expect(html).not.toContain('href="/admin');
  });
  it("provides seven native FAQs and makes unsettled policies explicit", () => {
    expect(html.match(/<details>/g)).toHaveLength(7);
    expect(html).toContain("El plazo de entrega está por confirmar");
    expect(html).toContain("rondas de revisión");
    expect(html).toContain("Sustituye la confirmación básica por WhatsApp");
  });
  it("embeds one lazy public demo with a full-screen fallback", () => {
    expect(html.match(/<iframe /g)).toHaveLength(1);
    expect(html).toContain('title="Demo interactiva de Jardín verde"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('src="https://invitanovi.com/invitaciones/jardin-encantado/demo"');
    expect(html).toContain("Abrir en pantalla completa");
    expect(html).toContain('aria-label="Diseños destacados; desliza para explorar"');
  });

  it("shows product and pricing before the FAQ", () => {
    const ids = ["landing-title", "designs-title", "steps-title", "includes-title", "extras-title", "product-title", "rsvp-title", "faq-title", "closing-title"];
    let previous = -1;
    for (const id of ids) {
      const position = html.indexOf(`id="${id}"`);
      expect(position).toBeGreaterThan(previous);
      previous = position;
    }
  });
});
