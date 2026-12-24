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
  it("provides seven native FAQs and states delivery time and revision rounds", () => {
    expect(html.match(/<details>/g)).toHaveLength(7);
    expect(html).toContain("De 1 a 2 días hábiles desde que recibimos tus datos y fotos");
    expect(html).toContain("2 rondas de cambios");
    expect(html).toContain("los cambios extra se cotizan por WhatsApp");
    expect(html).toContain("en lugar de recibirlas una por una en WhatsApp");
  });
  it("explains the process in three steps", () => {
    const steps = html.slice(html.indexOf('id="steps-title"'), html.indexOf('id="includes-title"'));
    expect(steps.match(/<li/g)).toHaveLength(3);
  });
  it("shows product and pricing before the FAQ", () => {
    const ids = ["landing-title", "steps-title", "includes-title", "extras-title", "faq-title", "closing-title"];
    let previous = -1;
    for (const id of ids) {
      const position = html.indexOf(`id="${id}"`);
      expect(position).toBeGreaterThan(previous);
      previous = position;
    }
  });
});
