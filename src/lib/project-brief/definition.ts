/**
 * Project Brief Definition — the declarative schema registry for project brief
 * content. Separate from EventFormDefinition; never renames or generalizes it.
 *
 * Slice 1 (PR1 Foundation):
 * - ProjectBriefDefinition versioning (v1 current)
 * - Bounded content field catalog with type/requiredness/limits
 * - Server-side validation helpers
 * - Optimistic concurrency (revision check)
 */

import { z } from "zod";

// ── Field type system ─────────────────────────────────────────────────────

export type BriefFieldType = "string" | "text" | "json" | "date";

export interface BriefFieldDefinition {
  /** Machine-readable key — must match the content object key. */
  key: string;
  /** Human-readable label for UI. */
  label: string;
  /** Zod-compatible type name. */
  type: BriefFieldType;
  /** If true, the field must be present in content. */
  required: boolean;
  /** Maximum character length for string/text fields. */
  maxLength?: number;
  /** JSON schema for json-type fields (bounds size/shape). */
  jsonSchema?: Record<string, unknown>;
}

// ── BriefDefinition version contract ──────────────────────────────────────

export interface ProjectBriefDefinition {
  /** Stable identifier for this definition (e.g. "brief-v1"). */
  id: string;
  /** Monotonic version — allows breaking content changes across versions. */
  version: number;
  /** Human-readable description. */
  description: string;
  /** Field catalog — the allowed content fields for this definition. */
  fields: BriefFieldDefinition[];
}

// ── V1: current definition ────────────────────────────────────────────────

const V1_TITLE_MAX = 200;
const V1_SUMMARY_MAX = 2000;

export const ProjectBriefDefinitionV1: ProjectBriefDefinition = {
  id: "brief-v1",
  version: 1,
  description: "Initial project brief definition — title, summary, and bounded content.",
  fields: [
    {
      key: "title",
      label: "Título",
      type: "string",
      required: true, // required at SAVE boundary for V1
      maxLength: V1_TITLE_MAX,
    },
    {
      key: "summary",
      label: "Resumen",
      type: "text",
      required: true, // required at SAVE boundary for V1
      maxLength: V1_SUMMARY_MAX,
    },
  ],
};

// ── Definition registry ───────────────────────────────────────────────────

const DEFINITIONS = new Map<string, ProjectBriefDefinition>([
  [ProjectBriefDefinitionV1.id, ProjectBriefDefinitionV1],
]);

/**
 * Resolve a definition by id+version. Returns undefined when the definition
 * is unavailable — callers MUST fail closed on null.
 */
export function resolveDefinition(
  definitionId: string,
  definitionVersion: number,
): ProjectBriefDefinition | undefined {
  const def = DEFINITIONS.get(definitionId);
  if (!def || def.version !== definitionVersion) return undefined;
  return def;
}

// ── Zod content boundary ──────────────────────────────────────────────────

/**
 * Zod schema for the brief content object. Enforces max lengths from the
 * V1 definition. This is the strict read/write boundary for `content jsonb`.
 */
export const ProjectBriefContentSchema = z.object({
  title: z.string().max(V1_TITLE_MAX).optional(),
  summary: z.string().max(V1_SUMMARY_MAX).optional(),
});

export type BriefContent = z.infer<typeof ProjectBriefContentSchema>;

// ── Error types ───────────────────────────────────────────────────────────

export interface BriefFieldError {
  path: string;
  message: string;
}

export interface BriefContentValidationResult {
  valid: boolean;
  errors: BriefFieldError[];
}

export interface BriefSaveResult {
  valid: boolean;
  errors: BriefFieldError[];
}

// ── Validation helpers ────────────────────────────────────────────────────

/**
 * Validate content against a definition's field catalog.
 * - Rejects unknown fields
 * - Enforces max length on string/text fields
 * - Enforces type correctness
 *
 * Does NOT enforce required-ness (that's the save boundary).
 */
export function validateBriefContent(
  content: Record<string, unknown>,
  definition: ProjectBriefDefinition,
): BriefContentValidationResult {
  const errors: BriefFieldError[] = [];
  const fieldsByKey = new Map(definition.fields.map((f) => [f.key, f]));

  for (const [key, value] of Object.entries(content)) {
    const field = fieldsByKey.get(key);
    if (!field) {
      errors.push({ path: key, message: `Unknown field: ${key}` });
      continue;
    }

    if (value === undefined || value === null) continue;

    if (field.type === "string" || field.type === "text") {
      if (typeof value !== "string") {
        errors.push({ path: key, message: `Field "${field.label}" must be a string` });
        continue;
      }
      if (field.maxLength && value.length > field.maxLength) {
        errors.push({
          path: key,
          message: `Field "${field.label}" exceeds maximum length of ${field.maxLength}`,
        });
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validate a brief save — enforces content boundaries PLUS required fields
 * (title and summary are required at save time for V1).
 */
export function validateBriefSave(
  content: Record<string, unknown>,
  definition: ProjectBriefDefinition,
): BriefSaveResult {
  const errors: BriefFieldError[] = [];

  // Enforce required fields at save boundary
  const requiredFields = definition.fields.filter((f) => f.required);
  for (const field of requiredFields) {
    const value = content[field.key];
    if (value === undefined || value === null || (typeof value === "string" && value.trim() === "")) {
      errors.push({ path: field.key, message: `Field "${field.label}" is required` });
    }
  }

  // Content validation (unknown fields, max lengths)
  const contentResult = validateBriefContent(content, definition);
  errors.push(...contentResult.errors);

  return { valid: errors.length === 0, errors };
}

// ── Optimistic concurrency ────────────────────────────────────────────────

/**
 * Check if a submitted revision conflicts with the current DB revision.
 * Returns true when the submitted revision is BEHIND the DB revision,
 * meaning another save has already advanced it.
 */
export function isRevisionConflict(
  submittedRevision: number,
  dbRevision: number,
): boolean {
  return submittedRevision < dbRevision;
}

// ── Save boundary types ───────────────────────────────────────────────────

/**
 * The shape of a project_briefs row for save operations.
 */
export interface ProjectBriefRow {
  project_id: string;
  definition_id: string;
  definition_version: number;
  revision: number;
  title: string | null;
  summary: string | null;
  content: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

/**
 * Brief update payload — what the admin submits.
 */
export const BriefUpdateSchema = z.object({
  title: z.string().min(1).max(V1_TITLE_MAX),
  summary: z.string().min(1).max(V1_SUMMARY_MAX),
  content: z.record(z.string(), z.unknown()).default({}),
  /** The revision the client last read — for optimistic concurrency. */
  expectedRevision: z.number().int().nonnegative(),
});

export type BriefUpdateInput = z.infer<typeof BriefUpdateSchema>;
