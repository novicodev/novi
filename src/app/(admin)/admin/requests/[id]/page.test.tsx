import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { historicalQuote as buildRequestQuote } from "@/../tests/helpers/commercial-fixtures";
const { getServiceRequest } = vi.hoisted(() => ({ getServiceRequest: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/actions/service-request-admin", () => ({ getServiceRequest }));
vi.mock("@/lib/actions/request-intake-admin", () => ({ getRequestIntakeSummary: async () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), notFound: vi.fn() }));
import Page from "./page";
const request = { public_ref: "sol-saved", status: "new", contact_name: "Fixture", contact_channel: "email", contact_value: "fixture@novi.test", event_type: "xv", event_date: "2030-06-15", catalog_design_id: "vino-editorial", requested_addons: ["novi-rsvp"], source: "landing", created_at: "2026-10-01T00:00:00Z", updated_at: "2026-10-01T00:00:00Z" };
beforeEach(() => getServiceRequest.mockReset());
describe("admin request historical quote", () => {
  it("reads identity, extras and total from the saved snapshot, alongside origin and contact", async () => {
    const quote = buildRequestQuote("cielo-floral", "cielo-luminoso", ["music"]);
    getServiceRequest.mockResolvedValue({ success: true, data: { ...request, commercial_snapshot: { ...quote, total: 43000, design: { ...quote.design, name: "Nombre histórico" } } } });
    const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ id: "r1" }) }));
    expect(html).toContain("Nombre histórico · Cielo luminoso");
    expect(html).toContain("$43.000 COP");
    expect(html).toContain("Música");
    expect(html).toContain("landing");
    expect(html).toContain("fixture@novi.test");
    expect(html).toContain("2030-06-15");
    expect(html).not.toContain("Moño rosa");
    expect(html).not.toContain("Gestión de invitados");
  });
  it("does not invent a historical quote when evidence is absent", async () => {
    getServiceRequest.mockResolvedValue({ success: true, data: request });
    const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ id: "r1" }) }));
    expect(html.match(/Por confirmar/g)).toHaveLength(3);
    expect(html).not.toContain("$59.900");
  });
});
