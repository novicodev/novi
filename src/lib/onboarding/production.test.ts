import { describe, expect, it } from "vitest";
import { productionDefinition, productionSteps, validateProductionAnswers } from "./production";

describe("catalog production onboarding", () => {
  it("splits the XV capture into short steps without creative choices", () => {
    const definition = productionDefinition("xv", []);
    expect(productionSteps("xv", definition)).toEqual(["xv-essentials", "xv-celebration", "xv-content", "xv-guests", "assets", "revisar"]);
    expect(productionSteps("first-communion", productionDefinition("first-communion", []))).toEqual(["xv-essentials", "xv-celebration", "xv-content", "revisar"]);
    expect(definition.sections.map((section) => section.label)).toEqual(["Datos", "Celebración", "Mensaje", "Invitados"]);
    expect(definition.sections.flatMap((section) => section.fields).some((field) => /palette|font|world|variant/.test(field.id))).toBe(false);
  });
  it("requires event facts, not a creative brief, and checks conditional ceremony", () => {
    const answers = { type: "xv", xvDisplayName: "Ana", xvDate: "2026-12-12", hasReligiousCeremony: "no", receptionVenue: "Salón", receptionAddress: "Calle 1", receptionTime: "18:00" };
    expect(validateProductionAnswers("xv", [], answers)).toEqual([]);
    expect(validateProductionAnswers("xv", [], { ...answers, hasReligiousCeremony: "yes" }).map((issue) => issue.path)).toContain("ceremonyVenue");
  });
  it("only requests addon inputs for effective capabilities", () => {
    const fields = (caps: string[]) => productionDefinition("xv", caps).sections.flatMap((section) => section.fields.map((field) => field.id));
    expect(fields([])).not.toContain("xvMusicInfo");
    expect(fields(["music", "noviRsvp"])).toContain("xvMusicInfo");
    expect(fields([])).not.toContain("xvRsvpDeadline");
    expect(fields(["noviRsvp"])).toContain("xvRsvpDeadline");
  });
  it("puts every grouped question in its own step", () => {
    for (const section of productionDefinition("xv", ["dress_code", "gifts", "whatsappRsvp"], "xv-romantico").sections) {
      const ids = section.fields.map((field) => field.id);
      for (const group of section.groups ?? []) expect(ids).toEqual(expect.arrayContaining([...group.fieldIds]));
    }
  });
  it("asks for a phone that WhatsApp can open and a link that the invitation can show", () => {
    const answers = { type: "xv", xvDisplayName: "Ana", xvDate: "2026-12-12", hasReligiousCeremony: "no", receptionVenue: "Salón", receptionAddress: "Calle 1", receptionTime: "18:00", xvRsvpPhone: "300 123 4567" };
    const paths = (extra: Record<string, string>) => validateProductionAnswers("xv", ["whatsappRsvp"], { ...answers, ...extra }).map((issue) => issue.path);
    expect(paths({ receptionMapsUrl: "https://maps.app.goo.gl/AbC123" })).toEqual([]);
    expect(paths({ xvRsvpPhone: "123 4567" })).toEqual(["xvRsvpPhone"]);
    expect(paths({ receptionMapsUrl: "https://waze.com/ul/abc" })).toEqual(["receptionMapsUrl"]);
  });
});
