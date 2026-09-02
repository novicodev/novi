import { describe, it, expect } from "vitest";
import {
  CreateBriefSchema,
  BriefUpdatePayloadSchema,
  BriefV2ContentSchema,
  CreateBriefV2Schema,
} from "./schemas";
import { VISUAL_PREFERENCES, PALETTE_TOKENS, TYPOGRAPHY_OPTIONS } from "./definition";

describe("schemas strict — top-level rejects unknown fields", () => {
  it("CreateBriefSchema rejects unknown top-level field via strict()", () => {
    const result = CreateBriefSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      definitionId: "brief-v2",
      definitionVersion: 2,
      title: "T",
      summary: "S",
      content: {},
      unknownTop: "x",
    } as unknown as Record<string, unknown>);
    expect(result.success).toBe(false);
  });

  it("BriefUpdatePayloadSchema rejects unknown field via strict()", () => {
    const result = BriefUpdatePayloadSchema.safeParse({
      title: "T",
      summary: "S",
      content: {},
      expectedRevision: 0,
      unknownField: "x",
    } as unknown as Record<string, unknown>);
    expect(result.success).toBe(false);
  });
});

describe("BriefV2ContentSchema strict validation", () => {
  it("accepts minimal valid V2 content", () => {
    const result = BriefV2ContentSchema.safeParse({
      title: "T",
      summary: "S",
    });
    expect(result.success).toBe(true);
  });

  it("rejects unknown field", () => {
    const result = BriefV2ContentSchema.safeParse({
      title: "T",
      summary: "S",
      unknownField: "x",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid palette token", () => {
    const result = BriefV2ContentSchema.safeParse({
      title: "T",
      summary: "S",
      palette: ["invalid-token"],
    });
    expect(result.success).toBe(false);
  });

  it("accepts hex palette", () => {
    const result = BriefV2ContentSchema.safeParse({
      title: "T",
      summary: "S",
      palette: ["#AABBCC"],
    });
    expect(result.success).toBe(true);
  });

  it("rejects visualPreferences outside vocab", () => {
    const result = BriefV2ContentSchema.safeParse({
      title: "T",
      summary: "S",
      visualPreferences: ["not-valid"],
    });
    expect(result.success).toBe(false);
  });

  it("rejects references with http", () => {
    const result = BriefV2ContentSchema.safeParse({
      title: "T",
      summary: "S",
      references: ["http://example.com"],
    });
    expect(result.success).toBe(false);
  });

  it("rejects desiredElements over 120 chars", () => {
    const result = BriefV2ContentSchema.safeParse({
      title: "T",
      summary: "S",
      desiredElements: ["x".repeat(121)],
    });
    expect(result.success).toBe(false);
  });

  it("accepts full valid V2", () => {
    const result = BriefV2ContentSchema.safeParse({
      title: "Boda elegante",
      summary: "Resumen",
      visualPreferences: [VISUAL_PREFERENCES[0]],
      palette: [PALETTE_TOKENS[0]],
      typography: TYPOGRAPHY_OPTIONS[0],
      references: ["https://example.com/inspo"],
      desiredElements: ["flores"],
      avoidElements: ["neón"],
      freeStyle: "Estilo libre",
    });
    expect(result.success).toBe(true);
  });
});

describe("CreateBriefV2Schema", () => {
  it("accepts valid V2 brief creation with strict content", () => {
    const result = CreateBriefV2Schema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      definitionId: "brief-v2",
      definitionVersion: 2,
      title: "T",
      summary: "S",
      content: {
        visualPreferences: [VISUAL_PREFERENCES[0]],
        palette: [PALETTE_TOKENS[0]],
      },
    });
    expect(result.success).toBe(true);
  });

  it("rejects unknown content field via strict content", () => {
    const result = CreateBriefV2Schema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      definitionId: "brief-v2",
      definitionVersion: 2,
      title: "T",
      summary: "S",
      content: { unknownField: "x" },
    });
    expect(result.success).toBe(false);
  });

  it("still allows V1 via generic CreateBriefSchema (legacy reads)", () => {
    const result = CreateBriefSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      definitionId: "brief-v1",
      definitionVersion: 1,
      title: "T",
      summary: "S",
      content: { title: "legacy" },
    });
    expect(result.success).toBe(true);
  });
});
