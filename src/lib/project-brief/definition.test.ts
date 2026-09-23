import { describe, it, expect } from "vitest";
import {
  ProjectBriefDefinitionV1,
  validateBriefContent,
  validateBriefSave,
  isRevisionConflict,
  resolveDefinition,
  ProjectBriefContentSchema,
  ProjectBriefContentSchemaV3,
  ProjectBriefDefinitionV3,
  type ProjectBriefDefinition,
} from "./definition";

// ── V1 Definition fixtures ────────────────────────────────────────────────
const TITLE_MAX = 200;
const SUMMARY_MAX = 2000;

// ── ProjectBriefContentSchema (Zod boundary) ──────────────────────────────

describe("ProjectBriefContentSchema", () => {
  it("accepts an empty object (all fields optional)", () => {
    expect(ProjectBriefContentSchema.safeParse({}).success).toBe(true);
  });

  it("accepts valid title and summary", () => {
    const result = ProjectBriefContentSchema.safeParse({
      title: "Boda de Ana y Luis",
      summary: "Celebración en Salón Central",
    });
    expect(result.success).toBe(true);
  });

  it("rejects title exceeding max length", () => {
    const result = ProjectBriefContentSchema.safeParse({
      title: "x".repeat(TITLE_MAX + 1),
    });
    expect(result.success).toBe(false);
  });

  it("rejects summary exceeding max length", () => {
    const result = ProjectBriefContentSchema.safeParse({
      summary: "x".repeat(SUMMARY_MAX + 1),
    });
    expect(result.success).toBe(false);
  });
});

// ── validateBriefContent ──────────────────────────────────────────────────

describe("validateBriefContent", () => {
  const def = ProjectBriefDefinitionV1;

  it("returns no errors for empty content (all fields optional)", () => {
    const result = validateBriefContent({}, def);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("returns no errors for valid content", () => {
    const result = validateBriefContent(
      { title: "Boda", summary: "Una boda hermosa" },
      def,
    );
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("returns error for unknown field", () => {
    const result = validateBriefContent(
      { unknownField: "value" },
      def,
    );
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual([
      { path: "unknownField", message: "Unknown field: unknownField" },
    ]);
  });

  it("returns error for field exceeding max length", () => {
    const result = validateBriefContent(
      { title: "x".repeat(TITLE_MAX + 1) },
      def,
    );
    expect(result.valid).toBe(false);
    expect(result.errors[0].path).toBe("title");
    expect(result.errors[0].message).toContain("exceeds maximum length");
  });

  it("returns error for non-string field", () => {
    const result = validateBriefContent(
      { title: 42 as unknown as string },
      def,
    );
    expect(result.valid).toBe(false);
    expect(result.errors[0].path).toBe("title");
    expect(result.errors[0].message).toContain("must be a string");
  });

  it("returns multiple errors for multiple invalid fields", () => {
    const result = validateBriefContent(
      {
        title: 42 as unknown as string,
        summary: "x".repeat(SUMMARY_MAX + 1),
        extra: true,
      },
      def,
    );
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(3);
  });
});

// ── validateBriefSave ─────────────────────────────────────────────────────

describe("validateBriefSave", () => {
  const def = ProjectBriefDefinitionV1;

  it("returns no errors for valid title and summary", () => {
    const result = validateBriefSave(
      { title: "Boda", summary: "Resumen" },
      def,
    );
    expect(result.valid).toBe(true);
  });

  it("returns error when title is missing", () => {
    const result = validateBriefSave({ summary: "Resumen" }, def);
    expect(result.valid).toBe(false);
    expect(result.errors[0].path).toBe("title");
    expect(result.errors[0].message).toContain("required");
  });

  it("returns error when summary is missing", () => {
    const result = validateBriefSave({ title: "Boda" }, def);
    expect(result.valid).toBe(false);
    expect(result.errors[0].path).toBe("summary");
    expect(result.errors[0].message).toContain("required");
  });

  it("combines missing-field and content errors", () => {
    const result = validateBriefSave(
      { extra: true },
      def,
    );
    expect(result.valid).toBe(false);
    // Should have errors for missing title, missing summary, and unknown field
    expect(result.errors.length).toBeGreaterThanOrEqual(2);
  });
});

// ── isRevisionConflict ────────────────────────────────────────────────────

describe("isRevisionConflict", () => {
  it("returns true when submitted revision is behind DB revision", () => {
    expect(isRevisionConflict(1, 2)).toBe(true);
  });

  it("returns false when submitted revision matches DB revision", () => {
    expect(isRevisionConflict(2, 2)).toBe(false);
  });

  it("returns false when submitted revision is ahead of DB revision", () => {
    expect(isRevisionConflict(3, 2)).toBe(false);
  });

  it("returns false at revision 0 vs 0 (first save)", () => {
    expect(isRevisionConflict(0, 0)).toBe(false);
  });
});

// ── resolveDefinition ─────────────────────────────────────────────────────

describe("resolveDefinition", () => {
  it("resolves the V1 definition by id and version", () => {
    const def = resolveDefinition("brief-v1", 1);
    expect(def).toBeDefined();
    expect(def?.id).toBe("brief-v1");
    expect(def?.version).toBe(1);
  });

  it("returns undefined for unknown definition id", () => {
    expect(resolveDefinition("brief-v99", 1)).toBeUndefined();
  });

  it("returns undefined for correct id but wrong version", () => {
    expect(resolveDefinition("brief-v1", 2)).toBeUndefined();
  });

  it("keeps brief-v2 readable and resolves the XV brief-v3 independently", () => {
    expect(resolveDefinition("brief-v2", 2)?.version).toBe(2);
    expect(resolveDefinition("brief-v3", 3)).toEqual(ProjectBriefDefinitionV3);
  });
});

describe("ProjectBriefContentSchemaV3", () => {
  const valid = {
    title: "Dirección creativa XV",
    summary: "Una propuesta luminosa inspirada en su vestido.",
    world: "cielo_de_ensueno",
    sensations: ["alegre", "delicada"],
  };

  it("accepts a concise direction without a palette or typography", () => {
    expect(ProjectBriefContentSchemaV3.safeParse(valid).success).toBe(true);
    expect(validateBriefSave(valid, ProjectBriefDefinitionV3).valid).toBe(true);
  });

  it("requires one to two bounded sensations", () => {
    expect(ProjectBriefContentSchemaV3.safeParse({ ...valid, sensations: [] }).success).toBe(false);
    expect(ProjectBriefContentSchemaV3.safeParse({ ...valid, sensations: ["alegre", "elegante", "moderna"] }).success).toBe(false);
  });

  it("keeps one visual world and bounded color modifiers", () => {
    expect(ProjectBriefContentSchemaV3.safeParse({ ...valid, preferredColors: ["pink"], excludedColors: ["blue"] }).success).toBe(true);
    expect(ProjectBriefContentSchemaV3.safeParse({ ...valid, preferredColors: ["pink", "lilac", "blue"] }).success).toBe(false);
    expect(ProjectBriefContentSchemaV3.safeParse({ ...valid, world: "inventado" }).success).toBe(false);
  });
});

// ── validateBriefContent with custom definition ───────────────────────────

describe("validateBriefContent — custom definition", () => {
  const customDef: ProjectBriefDefinition = {
    id: "brief-custom",
    version: 1,
    description: "Custom test definition",
    fields: [
      { key: "title", label: "Title", type: "string", required: false, maxLength: 10 },
      { key: "metadata", label: "Metadata", type: "json", required: false },
    ],
  };

  it("validates max length against custom definition", () => {
    const result = validateBriefContent(
      { title: "x".repeat(11) },
      customDef,
    );
    expect(result.valid).toBe(false);
    expect(result.errors[0].path).toBe("title");
  });

  it("accepts content within custom definition limits", () => {
    const result = validateBriefContent(
      { title: "Short" },
      customDef,
    );
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });
});
