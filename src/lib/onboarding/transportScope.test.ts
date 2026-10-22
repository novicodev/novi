import { describe, expect, it, vi } from "vitest";
import { wizardDefinition } from "./wizard";
import { productionDefinition } from "./production";
import { resolveOrganizedTransport } from "./transport";
import { EventFormAnswersSchema } from "./answersSchema";

vi.mock("server-only", () => ({}));
import { buildCorrectedEventState, replaceSectionAnswers } from "./correction";
import { compileXvRomantico } from "@/invitations/templates/xv-romantico/v1/compile";
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import { validateProductionAnswers } from "./production";

const ids = (definition: ReturnType<typeof wizardDefinition>) => definition.sections.flatMap((section) => section.fields.map((field) => field.id));
describe("transport scope and minimal data", () => {
  it("keeps transport out of legacy and unselected production forms", () => {
    expect(ids(wizardDefinition("xv", []))).not.toContain("hasOrganizedTransport");
    expect(ids(productionDefinition("xv", []))).not.toContain("transportMapsUrl");
    expect(ids(productionDefinition("xv", [], "rosa-ceremonial"))).not.toContain("transportDepartureTime");
    expect(ids(productionDefinition("xv", [], "xv-romantico"))).toContain("transportDepartureTime");
  });
  it("recognizes stable answer IDs and compiles transport without a written address", () => {
    const answers = { hasOrganizedTransport: "yes", transportMeetingPoint: "Plaza sintética", transportMapsUrl: "https://maps.app.goo.gl/Synthetic", transportDepartureDate: "2027-10-16", transportDepartureTime: "17:00" };
    expect(EventFormAnswersSchema.parse(answers)).toEqual(answers);
    expect(resolveOrganizedTransport(answers)).toMatchObject({ ok: true, data: { meetingPoint: { name: "Plaza sintética" }, departureAt: "2027-10-16T17:00:00-05:00" } });
    expect(resolveOrganizedTransport({ ...answers, transportAddress: "  " }).ok).toBe(true);
  });
  it("preserves active transport through canonical administrative correction", () => {
    const input = xvRomanticoFixtureInput();
    const corrected = buildCorrectedEventState({ eventType: "xv", templateKey: null, answers: input.correctedAnswers, eventIdentity: input.event, capabilities: input.commercialAccess.onboardingCapabilities, catalogDesignId: "xv-romantico" });
    expect(corrected.form_answers.transportAddress).toBe(input.correctedAnswers.transportAddress);
    expect(corrected.form_answers.transportMapsUrl).toBe(input.correctedAnswers.transportMapsUrl);
    expect(compileXvRomantico({ ...input, correctedAnswers: corrected.form_answers }).ok).toBe(true);
    const legacy = buildCorrectedEventState({ eventType: "xv", templateKey: "basic-event-v1", answers: input.correctedAnswers, eventIdentity: input.event, capabilities: [] });
    expect(legacy.form_answers.hasOrganizedTransport).toBeUndefined();
    expect(legacy.form_answers.xvDisplayName).toBe(input.correctedAnswers.xvDisplayName);
  });
  it("requires only the meeting name, Maps and departure fields when enabled", () => {
    const input = xvRomanticoFixtureInput();
    const answers = { ...input.correctedAnswers };
    delete answers.transportAddress; delete answers.transportInstructions;
    expect(validateProductionAnswers("xv", input.commercialAccess.onboardingCapabilities, answers, "xv-romantico")).toEqual([]);
    for (const field of ["transportMeetingPoint", "transportMapsUrl", "transportDepartureDate", "transportDepartureTime"]) {
      const missing = { ...answers }; delete missing[field];
      expect(validateProductionAnswers("xv", [], missing, "xv-romantico").map((issue) => issue.path)).toContain(field);
    }
  });
  it("drops an abandoned transport branch on checkpoint replacement and subsequent compilation", () => {
    const input = xvRomanticoFixtureInput();
    const section = productionDefinition("xv", [], "xv-romantico").sections.find((section) => section.id === "xv-celebration")!;
    const submitted = { hasReligiousCeremony: "no", receptionVenue: "Salón sintético", receptionAddress: "Calle sintética", receptionTime: "19:00", hasOrganizedTransport: "no" };
    const answers = replaceSectionAnswers({ persisted: input.correctedAnswers, submitted, sectionFieldIds: section.fields.map((field) => field.id) });
    expect(answers.transportMeetingPoint).toBeUndefined();
    const corrected = buildCorrectedEventState({ eventType: "xv", templateKey: null, answers, eventIdentity: input.event, catalogDesignId: "xv-romantico" });
    const compiled = compileXvRomantico({ ...input, correctedAnswers: corrected.form_answers });
    expect(compiled.ok).toBe(true);
    if (compiled.ok) expect(compiled.data.content.transport).toBeUndefined();
    expect(resolveOrganizedTransport({ ...input.correctedAnswers, hasOrganizedTransport: "no", transportMapsUrl: "invalid" })).toEqual({ ok: true, data: undefined });
  });

});
