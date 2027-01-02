import { describe, expect, it } from "vitest";
import { formatNit, legalSeller, readLegalSeller, termsVersion } from "./seller";

const env = { NOVI_LEGAL_NAME: "Vendedora Ficticia", NOVI_LEGAL_NIT: "900123456-8", NOVI_LEGAL_ADDRESS: "Calle Inventada 1 # 2-3", NOVI_LEGAL_CITY: "Bogotá",
  NOVI_LEGAL_IVA: "no", NOVI_LEGAL_EFFECTIVE_DATE: "2027-01-31", NEXT_PUBLIC_WHATSAPP_NUMBER: "573001234567" };

describe("the seller's legal details", () => {
  it("are published only when every one is there", () => {
    expect(legalSeller(env)).toMatchObject({ nit: "900.123.456-8", vat: false, phone: { label: "+57 300 123 4567", url: "https://wa.me/573001234567" } });
    for (const key of Object.keys(env)) {
      const { seller, problems } = readLegalSeller({ ...env, [key]: " " });
      expect(seller).toBeNull();
      expect(problems).toEqual([{ variable: key, reason: "falta" }]);
    }
    expect(readLegalSeller({}).problems).toHaveLength(7);
  });
  it("refuse filler and wrong values, and never repeat them", () => {
    for (const [key, value] of [["NOVI_LEGAL_NAME", "[nombre completo]"], ["NOVI_LEGAL_NAME", "Pendiente"], ["NOVI_LEGAL_ADDRESS", "Por confirmar"], ["NOVI_LEGAL_CITY", "xxxx"],
      ["NOVI_LEGAL_NIT", "900123456-7"], ["NOVI_LEGAL_NIT", "900123456"], ["NOVI_LEGAL_IVA", "tal vez"], ["NOVI_LEGAL_EFFECTIVE_DATE", "31/01/2027"], ["NOVI_LEGAL_EFFECTIVE_DATE", "2027-02-30"]]) {
      const { seller, problems } = readLegalSeller({ ...env, [key]: value });
      expect(seller, value).toBeNull();
      expect(problems.map((problem) => problem.variable)).toEqual([key]);
      expect(JSON.stringify(problems)).not.toContain(value);
    }
  });
  it("accept the usual ways to write a NIT and the IVA answer", () => {
    expect(formatNit("1.234.567.890-2")).toBe("1.234.567.890-2");
    expect(formatNit("900 123 456-8")).toBe("900.123.456-8");
    expect(formatNit("000000000-0")).toBeNull();
    expect(legalSeller({ ...env, NOVI_LEGAL_IVA: "Sí" })?.vat).toBe(true);
  });
  it("name the version that a client accepts", () => {
    expect(termsVersion(legalSeller(env)!)).toMatch(/^\d+:2027-01-31$/);
  });
});
