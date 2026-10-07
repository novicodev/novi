import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { COMMERCIAL_ADDONS } from "@/lib/commercial/addons";
import { ConfigureInvitation } from "./ConfigureInvitation";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe("optional addon demo references", () => {
  const render = () => renderToStaticMarkup(<ConfigureInvitation familySlug="cielo-floral" variantSlug="cielo-luminoso" initialAddons={[]} />);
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
