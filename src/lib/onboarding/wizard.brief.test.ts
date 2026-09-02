import { describe, expect, it } from "vitest";
import { WIZARD_STEPS } from "./wizard";

/**
 * RED phase — slice 2 task 1.2/2.1: linear-append steps for brief/assets
 * without touching NavigationGraph. These fail until wizard.ts is extended.
 */
describe("WIZARD_STEPS linear-append (PR2)", () => {
  it("exposes Brief de diseño and Assets as linear-append steps after Información", () => {
    const labels = WIZARD_STEPS.map((s) => s.label);
    expect(labels).toEqual([
      "Tipo de evento",
      "Tu evento",
      "Información",
      "Brief de diseño",
      "Assets",
      "Revisar",
    ]);
  });

  it("keeps brief and assets outside the event NavigationGraph ids", () => {
    const ids = WIZARD_STEPS.map((s) => s.id);
    expect(ids).toEqual(["tipo", "tu-evento", "informacion", "brief", "assets", "revisar"]);
    // NavigationGraph section ids remain event-graph derived (event/content); brief/assets are appended
    expect(ids).not.toContain("event");
    expect(ids).not.toContain("content");
  });

  it("never surfaces internal step numbering", () => {
    for (const step of WIZARD_STEPS) {
      expect(step.label).not.toMatch(/paso|step/i);
    }
  });
});
