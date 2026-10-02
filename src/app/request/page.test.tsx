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
    expect(html).toContain("Música · Sobre animado");
    expect(html).toContain("Volver a configurar");
    expect(html).toContain("Valor pendiente de confirmación");
    expect(html).not.toContain("Plan solicitado");
    expect(html).toContain("No tienes que pagar todavía");
  });
  it("returns unknown addon values to configuration", async () => {
    await expect(RequestPage({ searchParams: Promise.resolve({ family: "cielo-floral", configured: "1", addons: "giftRegistry" }) })).rejects.toThrow("/configurar");
  });
});
