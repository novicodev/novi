import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import RequestPage from "./page";

describe("RequestPage", () => {
  it("renders the onboarding wizard without the legacy advisory form", () => {
    const html = renderToStaticMarkup(<RequestPage />);

    expect(html).toContain('data-testid="wizard-shell"');
    expect(html).not.toContain("¿Prefieres que te asesoremos?");
    expect(html).not.toContain('name="contactValue"');
    expect(html).not.toContain("Enviar solicitud");
  });
});
