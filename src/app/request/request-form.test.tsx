import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RequestForm } from "./RequestForm";

const families = [
  { slug: "jardin-encantado", name: "Jardín encantado", variants: [
    { slug: "bosque-luminoso", name: "Bosque luminoso" },
    { slug: "atardecer", name: "Atardecer" },
  ] },
  { slug: "vino-editorial", name: "Vino editorial", variants: [
    { slug: "vino-tipografico", name: "Vino tipográfico" },
  ] },
];

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe("RequestForm", () => {
  it("renders minimum fields and anti-spam input", () => {
    const html = renderToStaticMarkup(<RequestForm />);
    expect(html).toContain('name="contactName"'); expect(html).toContain('name="contactValue"'); expect(html).toContain('name="eventType"');
    expect(html).toContain('name="consent"'); expect(html).toContain('name="website"'); expect(html).toContain("Enviar solicitud");
  });
  it("does not expose internal navigation or fields", () => { const html = renderToStaticMarkup(<RequestForm />); expect(html).not.toContain("/admin"); expect(html).not.toContain("internal_notes"); });
  it("shows a single design selection with the existing request fields", () => {
    const html = renderToStaticMarkup(
      <RequestForm
        families={families}
        selectedDesign={{
          familySlug: "jardin-encantado",
          variantSlug: "atardecer",
        }}
        selectedEventType="xv"
      />,
    );

    expect(html).toContain("Diseño de referencia (opcional)");
    expect(html).toContain("Jardín encantado");
    expect(html).not.toContain("Jardín encantado · Atardecer");
    expect(html).not.toContain('aria-label="Diseño de invitación"');
    expect(html).toContain('type="hidden"');
    expect(html).not.toContain('aria-label="Variante del diseño"');
    expect(html).toContain('name="familySlug"');
    expect(html).toContain('name="variantSlug"');
    expect(html).toContain('name="contactName"');
    expect(html).toContain('name="contactValue"');
    expect(html).toContain('name="eventDate"');
    expect(html).toContain('name="message"');
  });
});
