import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import RequestPage from "./page";

describe("RequestPage", () => {
  it("renders the public advisory request without creating a project", () => {
    const html = renderToStaticMarkup(<RequestPage />);

    expect(html).not.toContain('data-testid="wizard-shell"');
    expect(html).toContain('name="contactValue"');
    expect(html).toContain("Enviar solicitud");
  });
});
