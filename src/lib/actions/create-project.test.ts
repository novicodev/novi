import { describe, it, expect } from "vitest";
import {
  CreateBriefSchema,
  BriefUpdatePayloadSchema,
  CreateProjectWithBriefSchema,
} from "@/lib/project-brief/schemas";
import type { BriefCreateInput, BriefUpdatePayload } from "./create-project";
import {
  validateBriefForCreate,
  validateBriefForUpdate,
  buildActivityMetadata,
} from "@/lib/project-brief/action-helpers";

// ── CreateBriefSchema ─────────────────────────────────────────────────────

describe("CreateBriefSchema", () => {
  const valid = {
    projectId: "11111111-1111-4111-8111-111111111111",
    definitionId: "brief-v1",
    definitionVersion: 1,
    title: "Boda de Ana y Luis",
    summary: "Celebración en Salón Central",
    content: { notes: "Alguna nota" },
  };

  it("accepts a valid brief creation payload", () => {
    const result = CreateBriefSchema.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it("defaults content to empty object", () => {
    const result = CreateBriefSchema.safeParse({ ...valid, content: undefined });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.content).toEqual({});
  });

  it("rejects missing projectId", () => {
    const { projectId: _, ...rest } = valid;
    expect(CreateBriefSchema.safeParse(rest).success).toBe(false);
  });

  it("rejects missing title", () => {
    const { title: _, ...rest } = valid;
    expect(CreateBriefSchema.safeParse(rest).success).toBe(false);
  });

  it("rejects missing summary", () => {
    const { summary: _, ...rest } = valid;
    expect(CreateBriefSchema.safeParse(rest).success).toBe(false);
  });

  it("rejects invalid definitionId", () => {
    expect(
      CreateBriefSchema.safeParse({ ...valid, definitionId: "" }).success,
    ).toBe(false);
  });

  it("rejects non-positive definitionVersion", () => {
    expect(
      CreateBriefSchema.safeParse({ ...valid, definitionVersion: 0 }).success,
    ).toBe(false);
  });
});

describe("direct admin project reason", () => {
  const input = {
    customerId: "customer",
    orderId: "order",
    packageId: "package",
    slug: "proyecto-interno",
    formAnswers: {},
    briefTitle: "Proyecto interno",
    briefSummary: "Resumen",
    briefContent: {},
  };

  it("requires an explicit bounded operational reason", () => {
    expect(CreateProjectWithBriefSchema.safeParse(input).success).toBe(false);
    expect(CreateProjectWithBriefSchema.safeParse({ ...input, operationalReason: "Caso interno aprobado por operaciones" }).success).toBe(true);
    expect(CreateProjectWithBriefSchema.safeParse({ ...input, operationalReason: "corto" }).success).toBe(false);
  });
  it("defaults direct creation to Shared Runtime without a template", () => {
    const result = CreateProjectWithBriefSchema.safeParse({ ...input, operationalReason: "Caso interno aprobado por operaciones" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.projectMode).toBe("shared-runtime");
  });
  it("requires a template only for an explicit legacy project", () => {
    expect(CreateProjectWithBriefSchema.safeParse({ ...input, projectMode: "legacy-template", operationalReason: "Caso interno aprobado por operaciones" }).success).toBe(false);
  });
});

// ── BriefUpdatePayloadSchema ──────────────────────────────────────────────

describe("BriefUpdatePayloadSchema", () => {
  const valid = {
    title: "Boda Actualizada",
    summary: "Resumen actualizado",
    content: { notes: "Actualizado" },
    expectedRevision: 3,
  };

  it("accepts a valid update payload", () => {
    const result = BriefUpdatePayloadSchema.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it("defaults content to empty object", () => {
    const result = BriefUpdatePayloadSchema.safeParse({ ...valid, content: undefined });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.content).toEqual({});
  });

  it("rejects negative expectedRevision", () => {
    expect(
      BriefUpdatePayloadSchema.safeParse({ ...valid, expectedRevision: -1 }).success,
    ).toBe(false);
  });

  it("rejects non-integer expectedRevision", () => {
    expect(
      BriefUpdatePayloadSchema.safeParse({ ...valid, expectedRevision: 1.5 }).success,
    ).toBe(false);
  });
});

// ── validateBriefForCreate ────────────────────────────────────────────────

describe("validateBriefForCreate", () => {
  it("returns valid for correct input", () => {
    const input: BriefCreateInput = {
      projectId: "11111111-1111-4111-8111-111111111111",
      definitionId: "brief-v1",
      definitionVersion: 1,
      title: "Boda",
      summary: "Resumen",
      content: {},
    };
    const result = validateBriefForCreate(input);
    expect(result.valid).toBe(true);
  });

  it("returns invalid when title is empty string", () => {
    const input: BriefCreateInput = {
      projectId: "11111111-1111-4111-8111-111111111111",
      definitionId: "brief-v1",
      definitionVersion: 1,
      title: "",
      summary: "Resumen",
      content: {},
    };
    const result = validateBriefForCreate(input);
    expect(result.valid).toBe(false);
  });
});

// ── validateBriefForUpdate ────────────────────────────────────────────────

describe("validateBriefForUpdate", () => {
  it("returns valid for correct input with revision 0", () => {
    const input: BriefUpdatePayload = {
      title: "Boda",
      summary: "Resumen",
      content: {},
      expectedRevision: 0,
    };
    const result = validateBriefForUpdate(input, "brief-v1", 1);
    expect(result.valid).toBe(true);
  });

  it("returns invalid when stored definition is unavailable", () => {
    const input: BriefUpdatePayload = {
      title: "Boda",
      summary: "Resumen",
      content: {},
      expectedRevision: 0,
    };
    const result = validateBriefForUpdate(input, "brief-unknown", 99);
    expect(result.valid).toBe(false);
    expect(result.errors[0].path).toBe("definitionId");
  });
});

// ── buildActivityMetadata ─────────────────────────────────────────────────

describe("buildActivityMetadata", () => {
  it("builds metadata for brief creation", () => {
    const meta = buildActivityMetadata("brief_created", {
      definitionId: "brief-v1",
      definitionVersion: 1,
    });
    expect(meta.event_type).toBe("brief_created");
    expect(meta.metadata).toEqual({
      definitionId: "brief-v1",
      definitionVersion: 1,
    });
    expect(meta.occurred_at).toBeTruthy();
  });

  it("builds metadata for project creation", () => {
    const meta = buildActivityMetadata("project_created", {
      slug: "ana-perez-boda",
    });
    expect(meta.event_type).toBe("project_created");
    expect(meta.metadata).toEqual({ slug: "ana-perez-boda" });
  });

  it("defaults metadata to empty object when not provided", () => {
    const meta = buildActivityMetadata("brief_updated");
    expect(meta.metadata).toEqual({});
  });

  it("produces a valid ISO 8601 timestamp", () => {
    const meta = buildActivityMetadata("test_event");
    expect(new Date(meta.occurred_at).toISOString()).toBe(meta.occurred_at);
  });
});

// ── Schema edge cases ─────────────────────────────────────────────────────

describe("CreateBriefSchema — edge cases", () => {
  it("rejects title exceeding 200 characters", () => {
    expect(
      CreateBriefSchema.safeParse({
        projectId: "11111111-1111-4111-8111-111111111111",
        definitionId: "brief-v1",
        definitionVersion: 1,
        title: "x".repeat(201),
        summary: "Resumen",
      }).success,
    ).toBe(false);
  });

  it("rejects summary exceeding 2000 characters", () => {
    expect(
      CreateBriefSchema.safeParse({
        projectId: "11111111-1111-4111-8111-111111111111",
        definitionId: "brief-v1",
        definitionVersion: 1,
        title: "Boda",
        summary: "x".repeat(2001),
      }).success,
    ).toBe(false);
  });
});

describe("BriefUpdatePayloadSchema — edge cases", () => {
  it("rejects empty title", () => {
    expect(
      BriefUpdatePayloadSchema.safeParse({
        title: "",
        summary: "Resumen",
        content: {},
        expectedRevision: 0,
      }).success,
    ).toBe(false);
  });

  it("rejects empty summary", () => {
    expect(
      BriefUpdatePayloadSchema.safeParse({
        title: "Boda",
        summary: "",
        content: {},
        expectedRevision: 0,
      }).success,
    ).toBe(false);
  });
});
