import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RequestSuccess } from "./RequestSuccess";
import { historicalQuote as buildRequestQuote } from "@/../tests/helpers/commercial-fixtures";

describe("saved request confirmation", () => {
  it("shows the historical total and primary opt-in handoff", () => {
    const quote = { ...buildRequestQuote("cielo-floral", "cielo-luminoso", ["music"]), total: 43000 };
    const html = renderToStaticMarkup(<RequestSuccess reference="sol-saved" quote={quote} whatsappUrl="https://wa.me/573244196436?text=quote" />);
    expect(html).toContain("sol-saved");
    expect(html).toContain("$43.000 COP");
    expect(html).toContain("Música");
    expect(html).toContain("Continuar por WhatsApp");
    expect(html).toContain('target="_blank"');
    expect(html).not.toContain("$69.800");
  });
  it("keeps confirmation available without a number or historical evidence", () => {
    const html = renderToStaticMarkup(<RequestSuccess reference="sol-legacy" quote={null} />);
    expect(html).toContain("sol-legacy");
    expect(html).toContain("Por confirmar");
    expect(html).toContain("Te contactaremos");
    expect(html).not.toContain("wa.me");
    expect(html).not.toContain("Continuar por WhatsApp");
  });
});
