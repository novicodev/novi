import { describe, expect, it } from "vitest";
import { isGoogleMapsUrl } from "@/lib/forms/maps";
import { resolveOrganizedTransport } from "./transport";
import { EventFormAnswersSchema } from "./answersSchema";
import { productionTemplates } from "@/invitations/templates/registry";
import { ORGANIZED_TRANSPORT_DESIGN_IDS } from "./filter";
import { productionDefinition, validateProductionAnswers } from "./production";
const answers = { hasOrganizedTransport: "yes", transportMeetingPoint: "Plaza sintética", transportAddress: "Calle de prueba 1", transportMapsUrl: "https://maps.app.goo.gl/Synthetic", transportDepartureDate: "2027-10-16", transportDepartureTime: "17:00" };
describe("organized transport capture and public contract", () => {
  it("distinguishes departure from celebration and accepts old answers without transport", () => {
    expect(resolveOrganizedTransport(answers)).toMatchObject({ ok: true, data: { departureAt: "2027-10-16T17:00:00-05:00", meetingPoint: { name: "Plaza sintética" } } });
    expect(resolveOrganizedTransport({})).toEqual({ ok: true, data: undefined });
    expect(resolveOrganizedTransport({ ...answers, hasOrganizedTransport: "no" })).toEqual({ ok: true, data: undefined });
    expect(EventFormAnswersSchema.safeParse(answers).success).toBe(true);
  });
  it.each(["http://maps.google.com", "https://maps.google.com.evil.test", "https://user:pass@maps.google.com", "javascript:alert(1)", "https://example.com/maps", "https://google.com/search?q=x"])("rejects unsafe or non-map URL %s", (url) => {
    expect(isGoogleMapsUrl(url)).toBe(false);
    expect(resolveOrganizedTransport({ ...answers, transportMapsUrl: url }).ok).toBe(false);
    expect(EventFormAnswersSchema.safeParse({ ...answers, transportMapsUrl: url }).success).toBe(false);
  });
  it("only offers transport in production for the matching template", () => {
    const fields = (design: string) => productionDefinition("xv", [], design).sections.flatMap((section) => section.fields.map((field) => field.id));
    expect(fields("xv-romantico")).toContain("transportDepartureTime");
    expect(fields("rosa-ceremonial")).not.toContain("hasOrganizedTransport");
  });
  it("requires complete departure data only for the selected branch", () => {
    expect(resolveOrganizedTransport({ ...answers, transportDepartureDate: "2027-02-30" }).ok).toBe(false);
    expect(validateProductionAnswers("xv", [], { hasOrganizedTransport: "yes" }, "xv-romantico").map((issue) => issue.path)).toContain("transportDepartureTime");
    expect(validateProductionAnswers("xv", [], { hasOrganizedTransport: "no" }, "xv-romantico").map((issue) => issue.path)).not.toContain("transportDepartureTime");
  });
  it("asks for transport exactly in the designs that show it", () => {
    const shown = productionTemplates.filter((template) => template.production.organizedTransport).map((template) => template.release.implementationKey);
    expect([...ORGANIZED_TRANSPORT_DESIGN_IDS].sort()).toEqual(shown.sort());
  });
});
