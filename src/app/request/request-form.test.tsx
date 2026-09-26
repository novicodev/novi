import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RequestForm } from "./RequestForm";
describe("RequestForm", () => {
  it("renders minimum fields and anti-spam input", () => {
    const html = renderToStaticMarkup(<RequestForm />);
    expect(html).toContain('name="contactName"'); expect(html).toContain('name="contactValue"'); expect(html).toContain('name="eventType"');
    expect(html).toContain('name="consent"'); expect(html).toContain('name="website"'); expect(html).toContain("Enviar solicitud");
  });
  it("does not expose internal navigation or fields", () => { const html = renderToStaticMarkup(<RequestForm />); expect(html).not.toContain("/admin"); expect(html).not.toContain("internal_notes"); });
  it("keeps the selected portfolio design in the request", () => {
    const html = renderToStaticMarkup(
      <RequestForm selectedDesign={{ slug: "noche-de-gala", title: "Noche de gala" }} />,
    );

    expect(html).toContain("Diseño elegido");
    expect(html).toContain("Noche de gala");
    expect(html).toContain('name="designSlug"');
    expect(html).toContain('value="noche-de-gala"');
  });
});
