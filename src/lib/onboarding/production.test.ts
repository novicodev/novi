import { describe, expect, it } from "vitest";
import { productionDefinition, productionSteps, validateProductionAnswers } from "./production";

describe("catalog production onboarding", () => {
  it("uses five fixed steps without creative choices", () => {
    expect(productionSteps).toEqual(["xv-essentials", "xv-celebration", "xv-content", "assets", "revisar"]);
    const definition = productionDefinition("xv", []);
    expect(definition.sections.map((section) => section.label)).toEqual(["Datos", "Celebración", "Contenido"]);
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
});
