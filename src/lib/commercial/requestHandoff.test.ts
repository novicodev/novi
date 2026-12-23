import { describe, expect, it } from "vitest";
import { historicalQuote as buildRequestQuote } from "@/../tests/helpers/commercial-fixtures";
import { buildContactWhatsAppUrl, buildRequestWhatsAppUrl } from "./requestHandoff";

const quote = buildRequestQuote("cielo-floral", "cielo-luminoso", ["music", "photo-gallery"]);
describe("persisted request WhatsApp handoff", () => {
  it("encodes historical names, addons and total without rebuilding from the catalog", () => {
    const historical = { ...quote, design: { ...quote.design, name: "Diseño & jardín + azul" }, total: 12345 };
    const url = new URL(buildRequestWhatsAppUrl("+57 324 4196436", "sol-original", historical)!);
    expect(url.pathname).toBe("/573244196436");
    expect(url.searchParams.get("text")).toBe("Hola, quiero continuar con mi solicitud sol-original.\nDiseño: Diseño & jardín + azul · Cielo luminoso\nExtras: Música · Galería de fotos\nTotal cotizado: $12.345 COP");
  });
  it("keeps base-only and legacy requests truthful", () => {
    const base = buildRequestQuote("cielo-floral", "cielo-luminoso", []);
    expect(new URL(buildRequestWhatsAppUrl("573244196436", "sol-base", base)!).searchParams.get("text")).toContain("Extras: Sin extras");
    const legacy = new URL(buildRequestWhatsAppUrl("573244196436", "sol-legacy", null)!);
    expect(legacy.searchParams.get("text")).toContain("Total cotizado: Por confirmar");
    expect(legacy.searchParams.get("text")).not.toContain("59.900");
  });
  it.each([undefined, "", "   ", "abc", "abc573244196436", "123", "0123456789", "1234567890123456"])("omits invalid destination %s", (number) => {
    expect(buildRequestWhatsAppUrl(number, "sol-original", quote)).toBeUndefined();
  });
});

describe("public WhatsApp contact link", () => {
  it("builds a generic contact link only for a valid configured number", () => {
    expect(buildContactWhatsAppUrl("+57 324 419 6436")).toBe(
      `https://wa.me/573244196436?text=${encodeURIComponent("Hola, quiero información sobre las invitaciones de Novi.")}`,
    );
    expect(new URL(buildContactWhatsAppUrl("573244196436", "Hola, boda N°11")!).searchParams.get("text")).toBe("Hola, boda N°11");
    expect(buildContactWhatsAppUrl(undefined)).toBeUndefined();
    expect(buildContactWhatsAppUrl("not-a-number")).toBeUndefined();
  });
});
