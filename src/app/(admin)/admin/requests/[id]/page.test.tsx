import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { historicalQuote as buildRequestQuote } from "@/../tests/helpers/commercial-fixtures";
const { getServiceRequest } = vi.hoisted(() => ({ getServiceRequest: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/actions/service-request-admin", () => ({ getServiceRequest, addInternalNote: vi.fn(), qualifyServiceRequest: vi.fn(), updateServiceRequestStatus: vi.fn() }));
vi.mock("@/lib/actions/project-onboarding-admin", () => ({ activateProjectOnboarding: vi.fn(), convertServiceRequest: vi.fn(), getProjectActivationEvidence: vi.fn() }));
vi.mock("@/lib/actions/request-intake-admin", () => ({ getRequestIntakeSummary: async () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), notFound: vi.fn() }));
import Page from "./page";
const request = { public_ref: "sol-saved", status: "new", contact_name: "Fixture", contact_channel: "email", contact_value: "fixture@novi.test", event_type: "xv", event_date: "2030-06-15", catalog_design_id: "vino-editorial", requested_addons: ["novi-rsvp"], source: "landing", created_at: "2026-10-01T00:00:00Z", updated_at: "2026-10-01T00:00:00Z" };
beforeEach(() => getServiceRequest.mockReset());
/** The evidence of the request, apart from the order that is reviewed with today's catalog. */
const evidence = (html: string) => html.slice(html.indexOf('aria-label="Solicitud"'), html.indexOf("Estado de la solicitud"));
describe("admin request historical quote", () => {
  it("reads identity, extras and total from the saved snapshot, alongside origin and contact", async () => {
    const quote = buildRequestQuote("cielo-floral", "cielo-luminoso", ["music"]);
    getServiceRequest.mockResolvedValue({ success: true, data: { ...request, commercial_snapshot: { ...quote, total: 43000, design: { ...quote.design, name: "Nombre histórico" } } } });
    const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ id: "r1" }) }));
    const saved = evidence(html);
    expect(saved).toContain("Nombre histórico · Cielo luminoso");
    expect(saved).toContain("$43.000 COP");
    expect(saved).toContain("Música");
    expect(saved).toContain("landing");
    expect(saved).toContain("sol-saved");
    expect(html).toContain("fixture@novi.test");
    expect(html).toContain("2030-06-15");
    expect(html).not.toContain("Moño rosa");
    expect(saved).not.toContain("Gestión de invitados");
  });
  it("does not invent a historical quote when evidence is absent", async () => {
    getServiceRequest.mockResolvedValue({ success: true, data: request });
    const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ id: "r1" }) }));
    expect(evidence(html).match(/Por confirmar/g)).toHaveLength(3);
    expect(evidence(html)).not.toContain("$59.900");
  });
  it("opens with who asks, a way to write to them and their own words", async () => {
    const quote = buildRequestQuote("vitral", "vidriera", []);
    const html = async (changes: object) => {
      getServiceRequest.mockResolvedValue({ success: true, data: { ...request, commercial_snapshot: quote, message: "Diseño elegido: N°13 Vitral · 13-A Vidriera\n\nQuiero la de los vitrales", ...changes } });
      return renderToStaticMarkup(await Page({ params: Promise.resolve({ id: "r1" }) }));
    };
    const email = await html({});
    expect(email).toMatch(/<h1[^>]*>Fixture<\/h1>/);
    expect(email).toContain('href="mailto:fixture@novi.test"');
    expect(email).toContain("«Quiero la de los vitrales»");
    expect(email).not.toContain("Diseño elegido: N°13");
    const phone = await html({ contact_channel: "whatsapp", contact_value: "300 555 0142", source: "admin", message: "Llamó ayer" });
    expect(phone).toContain('href="https://wa.me/573005550142"');
    expect(phone).not.toContain("«");
  });
});
