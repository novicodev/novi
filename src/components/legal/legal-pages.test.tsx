import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); }, usePathname: () => "/" }));
import { LegalDetailsNotice } from "@/app/(admin)/admin/LegalDetailsNotice";
import SalesTermsPage from "@/app/condiciones/page";
import PrivacyPage from "@/app/privacidad/page";
import { SiteFrame } from "@/components/landing/SiteChrome";

const publish = () => { for (const [name, value] of Object.entries({ NOVI_LEGAL_NAME: "Vendedora Ficticia", NOVI_LEGAL_NIT: "900123456-8", NOVI_LEGAL_ADDRESS: "Calle Inventada 1 # 2-3",
  NOVI_LEGAL_CITY: "Bogotá", NOVI_LEGAL_IVA: "no", NOVI_LEGAL_EFFECTIVE_DATE: "2027-01-31", NEXT_PUBLIC_WHATSAPP_NUMBER: "573001234567" })) vi.stubEnv(name, value); };
const footer = () => renderToStaticMarkup(<SiteFrame closing={null}>x</SiteFrame>).split("<footer")[1];
beforeEach(() => { for (const name of ["NAME", "NIT", "ADDRESS", "CITY", "IVA", "EFFECTIVE_DATE"]) vi.stubEnv(`NOVI_LEGAL_${name}`, ""); });
afterEach(() => vi.unstubAllEnvs());

describe("the legal texts", () => {
  it("stay unpublished while a detail is missing, and the administrator sees which", () => {
    publish(); vi.stubEnv("NOVI_LEGAL_ADDRESS", "");
    expect(() => SalesTermsPage()).toThrow("NOT_FOUND");
    expect(renderToStaticMarkup(<PrivacyPage />)).not.toMatch(/Vendedora|900\.123/);
    expect(footer()).toContain("Invitaciones digitales, Colombia");
    expect(footer()).not.toMatch(/NIT|\/condiciones/);
    const notice = renderToStaticMarkup(<LegalDetailsNotice />);
    expect(notice).toContain("NOVI_LEGAL_ADDRESS");
    expect(notice).not.toMatch(/NOVI_LEGAL_NIT|900123456|Vendedora/);
  });
  it("are published together once the details are complete", () => {
    publish();
    for (const page of [renderToStaticMarkup(SalesTermsPage()), renderToStaticMarkup(<PrivacyPage />)]) {
      for (const text of ["Vendedora Ficticia", "900.123.456-8", "Calle Inventada 1 # 2-3", "31 de enero de 2027", "https://www.sic.gov.co"]) expect(page).toContain(text);
      expect(page).not.toMatch(/undefined|Borrador|\[/);
    }
    expect(footer()).toContain("Novi · NIT 900.123.456-8 · Bogotá");
    expect(footer()).toMatch(/\/privacidad.*\/condiciones.*sic\.gov\.co/);
    expect(footer()).not.toMatch(/Vendedora|Inventada/);
    expect(renderToStaticMarkup(<LegalDetailsNotice />)).toBe("");
  });
});
