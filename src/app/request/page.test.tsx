import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import RequestPage from "./page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  redirect: (href: string) => { throw new Error(`REDIRECT:${href}`); },
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: () => ({ select: () => ({ order: async () => ({ data: [] }) }) }) }) }));

describe("RequestPage", () => {
  it("renders the public advisory request without creating a project", async () => {
    const page = await RequestPage({});
    const html = renderToStaticMarkup(page);

    expect(html).not.toContain('data-testid="wizard-shell"');
    expect(html).toContain('name="contactValue"');
    expect(html).toContain("Enviar solicitud");
  });

  it("normalizes legacy design links to the canonical family and primary variant", async () => {
    await expect(RequestPage({
      searchParams: Promise.resolve({ design: "vino-editorial" }),
    })).rejects.toThrow("REDIRECT:/request?family=vino-editorial&variant=vino-tipografico&eventType=xv");
  });

  it("resolves family and variant slugs and validates event type from the query", async () => {
    const page = await RequestPage({
      searchParams: Promise.resolve({ family: "jardin-encantado", variant: "atardecer", eventType: "xv" }),
    });
    const html = renderToStaticMarkup(page);

    expect(html).toContain("Diseño de referencia (opcional)");
    expect(html).toContain("Jardín verde");
    expect(html).not.toContain("Atardecer");
    expect(html).toContain('name="familySlug"');
    expect(html).toContain('name="variantSlug"');
  });

  it("safely normalizes a mismatched variant to the family primary", async () => {
    const page = await RequestPage({
      searchParams: Promise.resolve({ family: "jardin-encantado", variant: "luna-violeta", eventType: "xv" }),
    });
    const html = renderToStaticMarkup(page);

    expect(html).toContain("Jardín verde");
    expect(html).not.toContain("Bosque luminoso");
  });

  it("ignores unknown families and event types", async () => {
    const page = await RequestPage({
      searchParams: Promise.resolve({ family: "unknown", variant: "atardecer", eventType: "conference" }),
    });
    const html = renderToStaticMarkup(page);

    expect(html).not.toContain("Jardín verde · Atardecer");
    expect(html).toContain('name="eventType"');
  });
});
