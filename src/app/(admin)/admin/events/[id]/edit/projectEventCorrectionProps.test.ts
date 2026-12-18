import { describe, expect, it } from "vitest";
import { buildProjectEventCorrectionProps } from "./projectEventCorrectionProps";

/**
 * One builder feeds the correction surface both from /admin/events/[id]/edit
 * and from the Datos y fotos tab (#375), so a correction gives the same result
 * from either place.
 */
const event = {
  id: "event-1",
  slug: "ana-luis-boda",
  name: "Ana y Luis",
  template: null,
  type: "boda",
  form_answers: { type: "boda", coupleNames: "Ana y Luis", date: "2030-06-15", location: "Salón Central" },
  projects: { templates: { definition_ref: "basic-event-v1" } },
};
const commercial = { onboardingCapabilities: [] as string[], production: false, catalogDesignId: null };

describe("buildProjectEventCorrectionProps", () => {
  it("returns the props the correction panel renders, with the canonical answers and derived config", () => {
    const props = buildProjectEventCorrectionProps(event, commercial);
    expect(props.eventId).toBe("event-1");
    expect(props.eventType).toBe("boda");
    expect(props.eventName).toBe("Ana y Luis");
    expect(props.initialAnswers).toMatchObject({ coupleNames: "Ana y Luis" });
    expect(props.initialConfig).toBeTruthy();
    expect(props.fields.sections.length).toBeGreaterThan(0);
  });

  it("returns serializable options without component references", () => {
    const props = buildProjectEventCorrectionProps(event, commercial);
    const options = props.fields.sections.flatMap((section) => section.fields.flatMap((field) => field.options ?? []));
    for (const option of options) expect(Object.keys(option).sort()).toEqual(expect.arrayContaining(["label", "value"]));
    expect(() => JSON.stringify(props)).not.toThrow();
  });

  it("degrades a pre-onboarding '{}' draft to empty answers", () => {
    const props = buildProjectEventCorrectionProps({ ...event, form_answers: {} }, commercial);
    expect(props.initialAnswers).not.toHaveProperty("coupleNames");
  });
});
