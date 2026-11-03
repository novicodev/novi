import { describe, expect, it } from "vitest";
import { getEventFormDefinition } from "./registry";
import { visibleFields } from "./graph";
import { validateProductionAnswers } from "./production";
import { EventFormAnswersSchema } from "./answersSchema";
import { validateSection } from "./wizard";

describe("First Communion declarative definition", () => {
  it("resolves its own factual questions without XV questions", () => {
    const fields = getEventFormDefinition("first-communion").sections.flatMap((s) => s.fields);
    expect(fields.map((f) => f.id)).toContain("celebrationMoments");
    expect(fields.some((f) => f.id.startsWith("xv"))).toBe(false);
  });
  it("accepts partial saves without required facts", () => {
    expect(EventFormAnswersSchema.safeParse({ celebrationMoments: "ceremony" }).success).toBe(true);
  });
  it.each(["ceremony", "reception", "both"])("validates complete %s facts", (selection) => {
    const answers = { celebrant: "Ana", celebrationMoments: selection,
      ceremonyDate: "2030-06-01", ceremonyTime: "10:00", ceremonyVenue: "Iglesia", ceremonyAddress: "Centro",
      receptionDate: "2030-06-01", receptionTime: "12:00", receptionVenue: "Salón", receptionAddress: "Norte" };
    expect(validateProductionAnswers("first-communion", [], answers)).toEqual([]);
    if (selection === "both") {
      expect(validateProductionAnswers("first-communion", [], { ...answers, receptionTime: "09:00" }).some((issue) => issue.path === "receptionTime")).toBe(true);
    }
  });
  it("requires a selected moment and only the selected location", () => {
    const fields = getEventFormDefinition("first-communion").sections.flatMap((s) => s.fields);
    expect(validateSection(visibleFields(fields, {}), {}).map((i) => i.path)).toContain("celebrationMoments");
    const visible = visibleFields(fields, { celebrationMoments: "reception" });
    expect(visible.map((f) => f.id)).not.toContain("ceremonyVenue");
    expect(visible.map((f) => f.id)).toContain("receptionVenue");
  });
});
