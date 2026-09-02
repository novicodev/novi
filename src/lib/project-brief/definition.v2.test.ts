import { describe, it, expect } from "vitest";
import {
  ProjectBriefDefinitionV1,
  ProjectBriefDefinitionV2,
  resolveDefinition,
  validateBriefSave,
  ProjectBriefContentSchemaV2,
  VISUAL_PREFERENCES,
  PALETTE_TOKENS,
  TYPOGRAPHY_OPTIONS,
} from "./definition";

describe("ProjectBriefDefinitionV2 contract", () => {
  it("has id brief-v2 and version 2", () => {
    expect(ProjectBriefDefinitionV2.id).toBe("brief-v2");
    expect(ProjectBriefDefinitionV2.version).toBe(2);
  });

  it("contains required V1-compatible title and summary plus 7 new fields", () => {
    const keys = ProjectBriefDefinitionV2.fields.map((f) => f.key);
    expect(keys).toContain("title");
    expect(keys).toContain("summary");
    expect(keys).toContain("visualPreferences");
    expect(keys).toContain("palette");
    expect(keys).toContain("typography");
    expect(keys).toContain("references");
    expect(keys).toContain("desiredElements");
    expect(keys).toContain("avoidElements");
    expect(keys).toContain("freeStyle");
  });

  it("title and summary remain required", () => {
    const title = ProjectBriefDefinitionV2.fields.find((f) => f.key === "title");
    const summary = ProjectBriefDefinitionV2.fields.find((f) => f.key === "summary");
    expect(title?.required).toBe(true);
    expect(summary?.required).toBe(true);
  });

  it("exposes closed vocabularies", () => {
    expect(VISUAL_PREFERENCES.length).toBeGreaterThan(0);
    expect(PALETTE_TOKENS.length).toBeGreaterThan(0);
    expect(TYPOGRAPHY_OPTIONS.length).toBeGreaterThan(0);
  });
});

describe("resolveDefinition V2/V1 compatibility", () => {
  it("resolves V2 by id and version", () => {
    const def = resolveDefinition("brief-v2", 2);
    expect(def?.id).toBe("brief-v2");
    expect(def?.version).toBe(2);
  });

  it("still resolves V1 for legacy reads", () => {
    const def = resolveDefinition("brief-v1", 1);
    expect(def).toBeDefined();
    expect(def?.id).toBe("brief-v1");
  });

  it("returns undefined for stale/unknown version", () => {
    expect(resolveDefinition("brief-v2", 1)).toBeUndefined();
    expect(resolveDefinition("brief-v2", 99)).toBeUndefined();
    expect(resolveDefinition("brief-v1", 2)).toBeUndefined();
  });

  it("returns undefined for unknown id", () => {
    expect(resolveDefinition("brief-v99", 1)).toBeUndefined();
  });
});

describe("validateBriefSave V2 — strict boundaries", () => {
  const def = ProjectBriefDefinitionV2;

  it("rejects unknown fields", () => {
    const result = validateBriefSave(
      { title: "T", summary: "S", unknownField: "x" } as Record<string, unknown>,
      def,
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.path === "unknownField")).toBe(true);
  });

  it("rejects bad types", () => {
    const result = validateBriefSave(
      { title: "T", summary: "S", typography: 123 as unknown as string } as Record<string, unknown>,
      def,
    );
    expect(result.valid).toBe(false);
  });

  it("rejects overlong freeStyle (>2000)", () => {
    const result = validateBriefSave(
      { title: "T", summary: "S", freeStyle: "x".repeat(2001) } as Record<string, unknown>,
      def,
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.path === "freeStyle")).toBe(true);
  });

  it("rejects excess visualPreferences (>5)", () => {
    const result = validateBriefSave(
      {
        title: "T",
        summary: "S",
        visualPreferences: ["a", "b", "c", "d", "e", "f"],
      } as unknown as Record<string, unknown>,
      def,
    );
    expect(result.valid).toBe(false);
  });

  it("rejects visualPreferences with closed vocabulary violation", () => {
    const result = validateBriefSave(
      { title: "T", summary: "S", visualPreferences: ["not-a-valid-vocab"] } as unknown as Record<string, unknown>,
      def,
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.path === "visualPreferences")).toBe(true);
  });

  it("rejects palette with invalid hex and non-token", () => {
    const result = validateBriefSave(
      { title: "T", summary: "S", palette: ["not-a-color"] } as unknown as Record<string, unknown>,
      def,
    );
    expect(result.valid).toBe(false);
  });

  it("accepts palette with hex and token", () => {
    const result = validateBriefSave(
      { title: "T", summary: "S", palette: ["#FF00AA", PALETTE_TOKENS[0]] } as unknown as Record<string, unknown>,
      def,
    );
    expect(result.valid).toBe(true);
  });

  it("rejects typography outside closed vocab", () => {
    const result = validateBriefSave(
      { title: "T", summary: "S", typography: "invalid-typography" } as Record<string, unknown>,
      def,
    );
    expect(result.valid).toBe(false);
  });

  it("rejects references with non-https URL", () => {
    const result = validateBriefSave(
      { title: "T", summary: "S", references: ["http://example.com"] } as unknown as Record<string, unknown>,
      def,
    );
    expect(result.valid).toBe(false);
  });

  it("rejects references over 500 chars", () => {
    const longUrl = "https://example.com/" + "x".repeat(500);
    const result = validateBriefSave(
      { title: "T", summary: "S", references: [longUrl] } as unknown as Record<string, unknown>,
      def,
    );
    expect(result.valid).toBe(false);
  });

  it("rejects desiredElements over 10 items", () => {
    const result = validateBriefSave(
      {
        title: "T",
        summary: "S",
        desiredElements: Array.from({ length: 11 }, (_, i) => `elem ${i}`),
      } as unknown as Record<string, unknown>,
      def,
    );
    expect(result.valid).toBe(false);
  });

  it("rejects desiredElements item over 120 chars", () => {
    const result = validateBriefSave(
      { title: "T", summary: "S", desiredElements: ["x".repeat(121)] } as unknown as Record<string, unknown>,
      def,
    );
    expect(result.valid).toBe(false);
  });

  it("accepts valid V2 content", () => {
    const result = validateBriefSave(
      {
        title: "Boda elegante",
        summary: "Resumen breve",
        visualPreferences: [VISUAL_PREFERENCES[0]],
        palette: [PALETTE_TOKENS[0]],
        typography: TYPOGRAPHY_OPTIONS[0],
        references: ["https://example.com/inspo"],
        desiredElements: ["flores blancas"],
        avoidElements: ["brillo excesivo"],
        freeStyle: "Estilo libre válido",
      } as Record<string, unknown>,
      def,
    );
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });
});

describe("ProjectBriefContentSchemaV2 strict", () => {
  it("rejects unknown fields via strict()", () => {
    const result = ProjectBriefContentSchemaV2.safeParse({
      title: "T",
      summary: "S",
      unknownField: "x",
    });
    expect(result.success).toBe(false);
  });

  it("requires title and summary", () => {
    const result = ProjectBriefContentSchemaV2.safeParse({});
    expect(result.success).toBe(false);
  });

  it("accepts minimal valid V2", () => {
    const result = ProjectBriefContentSchemaV2.safeParse({
      title: "T",
      summary: "S",
    });
    expect(result.success).toBe(true);
  });
});

describe("separation from EventFormDefinition", () => {
  it("brief V2 field ids do not collide with event form field intent", async () => {
    const { baseEventFormDefinition } = await import("@/lib/onboarding/registry");
    const eventFieldIds = new Set(baseEventFormDefinition.sections.flatMap((s) => s.fields.map((f) => f.id)));
    const briefFieldIds = ProjectBriefDefinitionV2.fields.map((f) => f.key);
    // At least palette/typography are not event fields
    expect(briefFieldIds).toContain("palette");
    expect(briefFieldIds).toContain("typography");
    // Ensure no brief field accidentally uses EventFormDefinition's canonical keys for data confusion
    // Brief must not contain celebrant/date/time/location from event
    for (const id of ["celebrant", "date", "time", "location"]) {
      expect(briefFieldIds.includes(id)).toBe(false);
      // but event does
      if (id === "celebrant" || id === "date") expect(eventFieldIds.has(id)).toBe(true);
    }
  });

  it("V1 definition still has only title and summary", () => {
    const keys = ProjectBriefDefinitionV1.fields.map((f) => f.key).sort();
    expect(keys).toEqual(["summary", "title"]);
  });
});
