import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { COMMERCIAL_ADDONS } from "@/lib/commercial/addons";
import { ConfigureInvitation } from "./ConfigureInvitation";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe("optional addon demo references", () => {
  const render = () => renderToStaticMarkup(<ConfigureInvitation familySlug="cielo-floral" variantSlug="cielo-luminoso" initialAddons={[]} />);
  it("allows Astro addon intent and explains that Novi confirms them", () => {
    const html = renderToStaticMarkup(<ConfigureInvitation familySlug="vino-editorial" variantSlug="vino-tipografico" initialAddons={["music", "photo-gallery", "animated-envelope"]} />);
    expect(html).not.toMatch(/<(?:input|button)[^>]* disabled(?:=|>| )/);
    expect(html).not.toContain("No disponible");
    expect(html).toContain("te escribimos para confirmar contigo los extras");
    expect(html).not.toContain("administrativa");
    expect(html.match(/checked=""/g)).toHaveLength(3);
  });
  it("never offers an extra the design cannot deliver", () => {
    const html = renderToStaticMarkup(<ConfigureInvitation familySlug="dalia-coral" variantSlug="flor-gigante" initialAddons={[]} />);
    for (const name of ["Música", "Galería de fotos", "Gestión de invitados"]) expect(html).toContain(name);
    expect(html).not.toContain("Sobre animado");
    expect(html).toContain("$79.900");
    expect(render()).toContain("$59.900");
    expect(render()).toContain("Sobre animado");
  });
  it("omits demo controls when there is no curated reference", () => {
    expect(render()).not.toContain("Ver demo");
  });
  it("renders a separate accessible link outside the selection label", () => {
    const addon = COMMERCIAL_ADDONS[0];
    addon.demoUrl = "/invitaciones/cielo-floral/demo";
    try {
      const html = render();
      expect(html).toContain('href="/invitaciones/cielo-floral/demo"');
      expect(html).toContain('aria-label="Ver demo de Música (abre en otra pestaña)"');
      expect(html).toMatch(/<\/label><a [^>]*href="\/invitaciones\/cielo-floral\/demo"/);
      expect(html).toContain('type="checkbox"');
    } finally {
      delete addon.demoUrl;
    }
  });
});
