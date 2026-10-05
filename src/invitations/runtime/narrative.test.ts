import { describe, expect, it } from "vitest";
import { NarrativeConfigSchema } from "./invitationConfigV1";
import { projectNarrative, type NarrativeConfig } from "./narrative";

describe("closed narrative slots", () => {
  it.each(["opening", "reflection", "transition", "closing"])("accepts bounded authored content for %s", (role) => {
    for (const block of [
      { heading: "Bienvenidos", paragraphs: [] },
      { paragraphs: ["Texto aprobado."] },
      { heading: "Bienvenidos", paragraphs: ["Texto aprobado."], attribution: "Ana" },
    ]) {
      expect(NarrativeConfigSchema.safeParse({ [role]: block }).success).toBe(true);
    }
  });

  it.each(["moments", "venue", "rsvp", "gallery"])("accepts semantic transition target %s", (target) => {
    expect(NarrativeConfigSchema.safeParse({ transition: { paragraphs: ["Texto aprobado."], target } }).success).toBe(true);
  });

  it("omits invalid slots atomically when a caller bypasses schema validation", () => {
    const opening = { paragraphs: ["Texto exacto."], attribution: "Ana" };
    expect(projectNarrative({ opening, closing: { paragraphs: [], attribution: "Huérfana" } } as NarrativeConfig)).toEqual({ opening });
  });

  it("allows an absent narrative without manufacturing slots", () => {
    expect(NarrativeConfigSchema.parse({})).toEqual({});
  });

  it.each([
    { quote: { paragraphs: ["Texto"] } },
    { opening: { paragraphs: [], attribution: "Ana" } },
    { reflection: { heading: " ", paragraphs: [] } },
    { closing: { paragraphs: [" "] } },
    { transition: { paragraphs: ["Texto"], target: "#venue" } },
    { transition: { paragraphs: ["Texto"], target: "music" } },
    { opening: { paragraphs: ["Texto"], target: "venue" } },
    { opening: { paragraphs: ["Texto"], hosts: "Familia" } },
    { opening: { paragraphs: ["Texto"], guest: "María" } },
    { opening: { paragraphs: ["<p>Texto</p>"] } },
    { opening: { paragraphs: ["Texto"], className: "hidden" } },
    { opening: { heading: "a".repeat(241), paragraphs: [] } },
    { opening: { paragraphs: ["a".repeat(1201)] } },
    { opening: { paragraphs: Array(9).fill("Texto") } },
    { opening: { paragraphs: ["Texto"], attribution: "a".repeat(201) } },
  ])("rejects empty, orphaned, unknown or executable narrative %#", (value) => {
    expect(NarrativeConfigSchema.safeParse(value).success).toBe(false);
  });
});
