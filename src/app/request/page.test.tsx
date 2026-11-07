vi.mock("server-only", () => ({}));
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import RequestPage from "./page";

vi.mock("next/navigation", () => ({ redirect: (href: string) => { throw new Error(`REDIRECT:${href}`); } }));
describe("commercial request navigation", () => {
  it("requires a design and completed configuration", async () => {
    await expect(RequestPage({})).rejects.toThrow("REDIRECT:/invitaciones");
    await expect(RequestPage({ searchParams: Promise.resolve({ design: "cielo-floral" }) })).rejects.toThrow("REDIRECT:/invitaciones/cielo-floral/configurar");
  });
  it("shows a read-only validated summary", async () => {
    const page = await RequestPage({ searchParams: Promise.resolve({ family: "cielo-floral", configured: "1", addons: "music,animated-envelope" }) });
    const html = renderToStaticMarkup(page);
    expect(html).toContain("Música");
    expect(html).toContain("Sobre animado");
    expect(html).toContain("$9.900");
    expect(html).toContain("$19.900");
    expect(html.indexOf("Resumen de tu solicitud")).toBeLessThan(html.indexOf("Enviar solicitud"));
    expect(html).toContain("$59.900");
    expect(html).toContain("$89.700");
    expect(html).toContain("Confirmación por WhatsApp incluida.");
    expect(html).toContain("Volver a configurar");
    expect(html).not.toContain("Valor pendiente de confirmación");
    expect(html).not.toContain("Plan solicitado");
    expect(html).toContain("No tienes que pagar ahora");
  });
  it("shows RSVP as a replacement and preserves reconfiguration IDs", async () => {
    const html = renderToStaticMarkup(await RequestPage({ searchParams: Promise.resolve({ family: "cielo-floral", configured: "1", addons: "novi-rsvp" }) }));
    expect(html).toContain("RSVP Novi sustituye la confirmación por WhatsApp.");
    expect(html).not.toContain("Confirmación por WhatsApp incluida.");
    expect(html).toContain("Volver a configurar");
    expect(html).toContain("$29.900");
    expect(html).toContain("$89.800");
  });
  it.each(["xv", "boda"])("preserves selected %s intent and a historical variant in the request form", async (eventType) => {
    const page = await RequestPage({ searchParams: Promise.resolve({ design: "jardin-encantado", variant: "atardecer", eventType, configured: "1" }) });
    const html = renderToStaticMarkup(page);
    expect(html).toContain(`<dt>Evento</dt><dd>${eventType === "xv" ? "15 años" : "Boda"}</dd>`);
    expect(html).toContain("Jardín verde · Atardecer");
  });
  it("returns unknown addon values to configuration", async () => {
    await expect(RequestPage({ searchParams: Promise.resolve({ family: "cielo-floral", configured: "1", addons: "giftRegistry" }) })).rejects.toThrow("/configurar");
  });
});

vi.mock("@/lib/analytics/capi-immediate", () => ({ scheduleCapiEvent: vi.fn() }));
