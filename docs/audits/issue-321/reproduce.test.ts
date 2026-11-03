// Diagnostic characterizations of main, NOT desired regression behavior.
// After a fix, replace the affected assertion with a negative regression test.
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { buildCorrectedEventState, replaceSectionAnswers } from "@/lib/onboarding/correction";
import { EventFormAnswersSchema } from "@/lib/onboarding/answersSchema";
import { wizardDefinition, validateSection } from "@/lib/onboarding/wizard";
import { productionDefinition, validateProductionAnswers } from "@/lib/onboarding/production";
import { visibleFields } from "@/lib/onboarding/graph";
import { compileXvRomantico } from "@/invitations/templates/xv-romantico/v1/compile";
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import { resolveRuntimeFacts } from "@/invitations/runtime/runtimeFacts";
import { resolveContentConfigV1 } from "@/invitations/runtime/compiler/canonical";

const identity = { name: "Evento sintético", slug: "audit-321" };

describe("#321 diagnostic evidence", () => {
  it("ONB-01: a valid current refine_idea answer disappears before checkpoint persistence", () => {
    const definition = wizardDefinition("xv", []);
    const section = definition.sections.find((candidate) => candidate.id === "xv-content")!;
    const submitted = { xvTextMode: "refine_idea", xvDedication: "Idea sintética que quiero conservar" };
    expect(validateSection(visibleFields(section.fields, submitted), submitted)).toEqual([]);
    const answers = EventFormAnswersSchema.parse(replaceSectionAnswers({
      persisted: { type: "xv", xvDisplayName: "Persona sintética" },
      submitted,
      sectionFieldIds: section.fields.map((field) => field.id),
    }));
    const state = buildCorrectedEventState({ eventType: "xv", templateKey: null, answers, eventIdentity: identity });
    expect(state.form_answers.xvTextMode).toBe("refine_idea");
    expect(state.form_answers).not.toHaveProperty("xvDedication");
    expect(JSON.stringify(state)).not.toContain(submitted.xvDedication);
  });

  it("ONB-02: short Maps URL passes capture and correction but disappears from a successful release", () => {
    const input = xvRomanticoFixtureInput(true);
    const answers = { ...input.correctedAnswers, receptionMapsUrl: "https://maps.app.goo.gl/Synthetic321" };
    const caps = input.commercialAccess.onboardingCapabilities;
    expect(validateProductionAnswers("xv", caps, { ...answers, xvRsvpPhone: "+573000000000" }, "xv-romantico")).toEqual([]);
    const corrected = buildCorrectedEventState({ eventType: "xv", templateKey: null,
      answers: EventFormAnswersSchema.parse(answers), eventIdentity: identity,
      capabilities: caps, catalogDesignId: "xv-romantico" });
    expect(corrected.form_answers.receptionMapsUrl).toBe(answers.receptionMapsUrl);
    const compiled = compileXvRomantico({ ...input, correctedAnswers: corrected.form_answers });
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
    expect(compiled.data.content.moments[0].venue).not.toHaveProperty("map");
    const control = compileXvRomantico({ ...input, correctedAnswers: { ...corrected.form_answers,
      receptionMapsUrl: "https://maps.google.com/?q=Synthetic321" } });
    expect(control.ok).toBe(true);
    if (!control.ok) throw new Error(JSON.stringify(control.errors));
    expect(control.data.content.moments[0].venue.map?.href).toContain("maps.google.com");
  });

  it("ONB-03: required but invalid WhatsApp passes completeness and compilation without RSVP", () => {
    const input = xvRomanticoFixtureInput(true);
    const caps = input.commercialAccess.onboardingCapabilities;
    const answers = { ...input.correctedAnswers, xvRsvpPhone: "123" };
    expect(productionDefinition("xv", caps, "xv-romantico").sections
      .flatMap((section) => section.fields).find((field) => field.id === "xvRsvpPhone")?.required).toBe(true);
    expect(EventFormAnswersSchema.safeParse(answers).success).toBe(true);
    expect(validateProductionAnswers("xv", caps, answers, "xv-romantico")).toEqual([]);
    const compiled = compileXvRomantico({ ...input, correctedAnswers: answers });
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
    expect(compiled.data.capabilities.whatsappRsvp).toBeUndefined();
    const valid = compileXvRomantico({ ...input, correctedAnswers: { ...answers, xvRsvpPhone: "+57 300 000 0000" } });
    expect(valid.ok).toBe(true);
    if (!valid.ok) throw new Error(JSON.stringify(valid.errors));
    expect(valid.data.capabilities.whatsappRsvp?.payload.phone).toBe("573000000000");
  });

  it.each(["boda", "cumpleanos"])("control: %s keeps protagonist/message through correction and factual projection", (type) => {
    const answers = EventFormAnswersSchema.parse({ type,
      ...(type === "boda" ? { coupleNames: "Pareja sintética" } : { celebrant: "Persona sintética" }),
      date: "2027-12-12", time: "18:00", location: "Salón sintético", address: "Calle de muestra",
      message: "Mensaje sintético", welcome: "Bienvenida sintética" });
    const corrected = buildCorrectedEventState({ eventType: type, templateKey: null, answers, eventIdentity: identity });
    expect(corrected.form_answers.message).toBe(answers.message);
    // Boda coupleNames is deliberately B-canonical; null structured celebrant is not loss.
    expect(corrected.invitation_config.event.protagonists).toBe(type === "boda" ? answers.coupleNames : answers.celebrant);
    const facts = resolveRuntimeFacts({ answers: corrected.form_answers, identity: { ...identity, type }, capabilities: [] });
    const content = resolveContentConfigV1({ facts, timeZone: "America/Bogota" });
    expect(content.ok).toBe(true);
    if (!content.ok) throw new Error(JSON.stringify(content.errors));
    expect(content.data.content.narrative.opening?.paragraphs).toEqual([answers.message]);
    expect(content.data.publicFacts.event.type).toBe(type === "boda" ? "wedding" : "birthday");
  });
});
