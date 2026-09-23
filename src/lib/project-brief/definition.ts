/**
 * Project Brief Definition — the declarative schema registry for project brief
 * content. Separate from EventFormDefinition; never renames or generalizes it.
 *
 * Slice 1 (PR1 Foundation) & 072-client-onboarding PR1:
 * - ProjectBriefDefinition versioning (v1 + v2)
 * - Bounded content field catalog with type/requiredness/limits
 * - Strict Zod schemas and server-side validation helpers
 * - V1 remains resolvable for legacy reads; V2 introduces visual brief fields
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

// ── V1: initial definition ────────────────────────────────────────────────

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
      required: true,
      maxLength: V1_TITLE_MAX,
    },
    {
      key: "summary",
      label: "Resumen",
      type: "text",
      required: true,
      maxLength: V1_SUMMARY_MAX,
    },
  ],
};

// ── V2: 072-client-onboarding — visual brief ───────────────────────────────

export const V2_TITLE_MAX = 200;
export const V2_SUMMARY_MAX = 2000;
export const V2_VISUAL_PREFERENCES_MAX = 5;
export const V2_PALETTE_MIN = 1;
export const V2_PALETTE_MAX = 5;
export const V2_REFERENCES_MAX = 5;
export const V2_REFERENCES_URL_MAX = 500;
export const V2_DESIRED_ELEMENTS_MAX = 10;
export const V2_AVOID_ELEMENTS_MAX = 10;
export const V2_ELEMENT_ITEM_MAX = 120;
export const V2_FREE_STYLE_MAX = 2000;

export const VISUAL_PREFERENCES = [
  "minimalista",
  "elegante",
  "romantico",
  "moderno",
  "rustico",
  "vintage",
  "bohemio",
  "clasico",
  "princesa",
  "floral",
  "glam",
  "fantasia",
  "coquette",
] as const;

export const CREATIVE_READINESS_OPTIONS = ["clear_idea", "references", "novi_help"] as const;

export const PALETTE_TOKENS = [
  "neutros",
  "pasteles",
  "vibrantes",
  "tierra",
  "monocromo",
  "jewel",
] as const;

export const TYPOGRAPHY_OPTIONS = [
  "serif",
  "sans",
  "script",
  "moderna",
  "clasica",
  "elegante",
] as const;

export type VisualPreference = (typeof VISUAL_PREFERENCES)[number];
export type PaletteToken = (typeof PALETTE_TOKENS)[number];
export type TypographyOption = (typeof TYPOGRAPHY_OPTIONS)[number];
export type CreativeReadiness = (typeof CREATIVE_READINESS_OPTIONS)[number];

// ── V3: concise XV design direction ──────────────────────────────────────

export const XV_SENSATIONS = [
  "elegante", "delicada", "magica", "alegre", "moderna", "intima",
] as const;
export const XV_VISUAL_WORLDS = [
  "rosa_ceremonial",
  "cielo_de_ensueno",
  "noche_de_gala",
  "jardin_encantado",
  "tierra_editorial",
] as const;
/**
 * A bounded creative grammar for a future runtime. It deliberately carries
 * only color ranges; composition, assets, and invitation layouts remain
 * decisions derived from the complete brief.
 */
export const XV_VISUAL_WORLD_RULES = {
  rosa_ceremonial: { primaryFamilies: ["blush", "dusty_rose", "mauve"], neutralFamilies: ["ivory", "cream", "champagne"], allowedAccents: ["soft_gold", "rose_gold"], saturation: "low_to_medium", contrast: "low_to_medium", temperature: "warm" },
  cielo_de_ensueno: { primaryFamilies: ["mist_blue", "lavender", "lilac", "navy"], neutralFamilies: ["ivory", "icy_white"], allowedAccents: ["gold", "silver"], saturation: "soft_to_medium", contrast: "medium_to_high", temperature: "cool" },
  noche_de_gala: { primaryFamilies: ["navy", "ink", "black"], neutralFamilies: ["cream", "ivory"], allowedAccents: ["antique_gold", "champagne", "burgundy"], saturation: "low_to_medium", contrast: "high", temperature: "neutral" },
  jardin_encantado: { primaryFamilies: ["forest", "sage", "emerald_sage"], neutralFamilies: ["cream", "ivory", "champagne"], allowedAccents: ["gold"], saturation: "medium", contrast: "medium_to_high", temperature: "warm" },
  tierra_editorial: { primaryFamilies: ["taupe", "stone", "ink", "paper"], neutralFamilies: ["cream"], allowedAccents: ["rust", "wine", "muted_gold"], saturation: "low", contrast: "medium_to_high", temperature: "warm" },
} as const satisfies Record<(typeof XV_VISUAL_WORLDS)[number], Record<string, readonly string[] | string>>;
export const XV_COLOR_FAMILIES = [
  "pink", "lilac", "blue", "green", "burgundy", "gold", "silver", "cream", "black", "other",
] as const;
export const V3_SENSATIONS_MIN = 1;
export const V3_SENSATIONS_MAX = 2;
export const V3_PREFERRED_COLORS_MAX = 2;
export const V3_COLOR_FAMILIES_MAX = 10;
export const V3_AVOID_ELEMENTS_MAX = 1200;

export const ProjectBriefDefinitionV3: ProjectBriefDefinition = {
  id: "brief-v3",
  version: 3,
  description: "Structured XV creative direction with one visual world, sensations, color preferences, open inspiration, and consented references.",
  fields: [
    { key: "title", label: "Título", type: "string", required: true, maxLength: V2_TITLE_MAX },
    { key: "summary", label: "Inspiración", type: "text", required: false, maxLength: V2_SUMMARY_MAX },
    { key: "world", label: "Mundo visual", type: "string", required: true, maxLength: 40 },
    {
      key: "sensations",
      label: "Sensaciones",
      type: "json",
      required: true,
      jsonSchema: { type: "array", minItems: V3_SENSATIONS_MIN, maxItems: V3_SENSATIONS_MAX, items: { type: "string", enum: [...XV_SENSATIONS] } },
    },
    {
      key: "preferredColors",
      label: "Color que quieres incluir",
      type: "json",
      required: false,
      jsonSchema: { type: "array", maxItems: V3_PREFERRED_COLORS_MAX, items: { type: "string", enum: [...XV_COLOR_FAMILIES] } },
    },
    {
      key: "excludedColors",
      label: "Color que prefieres evitar",
      type: "json",
      required: false,
      jsonSchema: { type: "array", maxItems: V3_COLOR_FAMILIES_MAX, items: { type: "string", enum: [...XV_COLOR_FAMILIES] } },
    },
    { key: "avoidElements", label: "Elementos o estilos a evitar", type: "text", required: false, maxLength: V3_AVOID_ELEMENTS_MAX },
  ],
};

const HEX_COLOR_RE = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/;

function isValidPaletteValue(value: string): boolean {
  if ((PALETTE_TOKENS as readonly string[]).includes(value)) return true;
  return HEX_COLOR_RE.test(value);
}

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export const ProjectBriefDefinitionV2: ProjectBriefDefinition = {
  id: "brief-v2",
  version: 2,
  description:
    "Visual project brief — title, summary, visual preferences, palette, typography, references, desired/avoid elements and free-form style guidance.",
  fields: [
    {
      key: "title",
      label: "Título",
      type: "string",
      required: true,
      maxLength: V2_TITLE_MAX,
    },
    {
      key: "summary",
      label: "Resumen",
      type: "text",
      required: true,
      maxLength: V2_SUMMARY_MAX,
    },
    {
      key: "creativeReadiness",
      label: "Punto de partida creativo",
      type: "string",
      required: false,
      maxLength: 50,
    },
    {
      key: "visualPreferences",
      label: "Preferencias visuales",
      type: "json",
      required: false,
      jsonSchema: {
        type: "array",
        maxItems: V2_VISUAL_PREFERENCES_MAX,
        items: { type: "string", enum: [...VISUAL_PREFERENCES] },
      },
    },
    {
      key: "palette",
      label: "Paleta",
      type: "json",
      required: false,
      jsonSchema: {
        type: "array",
        minItems: V2_PALETTE_MIN,
        maxItems: V2_PALETTE_MAX,
        items: { type: "string" },
      },
    },
    {
      key: "typography",
      label: "Tipografía",
      type: "string",
      required: false,
      maxLength: 50,
    },
    {
      key: "references",
      label: "Referencias",
      type: "json",
      required: false,
      jsonSchema: {
        type: "array",
        maxItems: V2_REFERENCES_MAX,
        items: { type: "string", maxLength: V2_REFERENCES_URL_MAX },
      },
    },
    {
      key: "desiredElements",
      label: "Elementos deseados",
      type: "json",
      required: false,
      jsonSchema: {
        type: "array",
        maxItems: V2_DESIRED_ELEMENTS_MAX,
        items: { type: "string", maxLength: V2_ELEMENT_ITEM_MAX },
      },
    },
    {
      key: "avoidElements",
      label: "Elementos a evitar",
      type: "json",
      required: false,
      jsonSchema: {
        type: "array",
        maxItems: V2_AVOID_ELEMENTS_MAX,
        items: { type: "string", maxLength: V2_ELEMENT_ITEM_MAX },
      },
    },
    {
      key: "freeStyle",
      label: "Estilo libre",
      type: "text",
      required: false,
      maxLength: V2_FREE_STYLE_MAX,
    },
  ],
};

// ── Definition registry ───────────────────────────────────────────────────

const DEFINITIONS = new Map<string, ProjectBriefDefinition>([
  [ProjectBriefDefinitionV1.id, ProjectBriefDefinitionV1],
  [ProjectBriefDefinitionV2.id, ProjectBriefDefinitionV2],
  [ProjectBriefDefinitionV3.id, ProjectBriefDefinitionV3],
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
 * V1 definition. This is the strict read/write boundary for `content jsonb` (V1).
 */
export const ProjectBriefContentSchema = z
  .object({
    title: z.string().max(V1_TITLE_MAX).optional(),
    summary: z.string().max(V1_SUMMARY_MAX).optional(),
  })
  .strict();

export type BriefContent = z.infer<typeof ProjectBriefContentSchema>;

// ── V2 strict Zod schemas (server+client boundary) ───────────────────────

const visualPreferencesSchema = z
  .array(z.enum(VISUAL_PREFERENCES as unknown as [string, ...string[]]))
  .max(V2_VISUAL_PREFERENCES_MAX)
  .optional();

const paletteSchema = z
  .array(
    z
      .string()
      .refine(isValidPaletteValue, { message: "Palette value must be a hex color or allowed token" }),
  )
  .min(V2_PALETTE_MIN)
  .max(V2_PALETTE_MAX)
  .optional();

const v3PreferredColorsSchema = z.array(z.enum(XV_COLOR_FAMILIES)).max(V3_PREFERRED_COLORS_MAX, `Puedes elegir hasta ${V3_PREFERRED_COLORS_MAX} colores`).optional();
const v3ExcludedColorsSchema = z.array(z.enum(XV_COLOR_FAMILIES)).max(V3_COLOR_FAMILIES_MAX).optional();

const typographySchema = z
  .enum(TYPOGRAPHY_OPTIONS as unknown as [string, ...string[]])
  .optional();

const creativeReadinessSchema = z
  .enum(CREATIVE_READINESS_OPTIONS as unknown as [string, ...string[]])
  .optional();

const referencesSchema = z
  .array(
    z
      .string()
      .max(V2_REFERENCES_URL_MAX)
      .refine(isHttpsUrl, { message: "Reference must be an https URL" }),
  )
  .max(V2_REFERENCES_MAX)
  .optional();

const elementArraySchema = (maxItems: number) =>
  z
    .array(z.string().max(V2_ELEMENT_ITEM_MAX))
    .max(maxItems)
    .optional();

export const ProjectBriefContentSchemaV2 = z
  .object({
    title: z.string().min(1).max(V2_TITLE_MAX),
    summary: z.string().min(1).max(V2_SUMMARY_MAX),
    creativeReadiness: creativeReadinessSchema,
    visualPreferences: visualPreferencesSchema,
    palette: paletteSchema,
    typography: typographySchema,
    references: referencesSchema,
    desiredElements: elementArraySchema(V2_DESIRED_ELEMENTS_MAX),
    avoidElements: elementArraySchema(V2_AVOID_ELEMENTS_MAX),
    freeStyle: z.string().max(V2_FREE_STYLE_MAX).optional(),
  })
  .strict();

export type BriefContentV2 = z.infer<typeof ProjectBriefContentSchemaV2>;

export const ProjectBriefContentSchemaV3 = z.object({
  title: z.string().min(1).max(V2_TITLE_MAX),
  summary: z.string().max(V2_SUMMARY_MAX).optional(),
  world: z.enum(XV_VISUAL_WORLDS),
  sensations: z.array(z.enum(XV_SENSATIONS)).min(V3_SENSATIONS_MIN, "Elige al menos una sensación").max(V3_SENSATIONS_MAX, `Puedes elegir hasta ${V3_SENSATIONS_MAX} sensaciones`),
  preferredColors: v3PreferredColorsSchema,
  excludedColors: v3ExcludedColorsSchema,
  avoidElements: z.string().max(V3_AVOID_ELEMENTS_MAX).optional(),
}).strict();

export type ProjectBriefContentV3 = z.infer<typeof ProjectBriefContentSchemaV3>;

/**
 * Strict V1 schema requiring title/summary — mirrors the save boundary for V1.
 */
export const ProjectBriefContentSchemaV1Strict = z
  .object({
    title: z.string().min(1).max(V1_TITLE_MAX),
    summary: z.string().min(1).max(V1_SUMMARY_MAX),
  })
  .strict();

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
 * - Enforces vocabularies, hex, URL, and array bounds for V2 json fields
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
      // V2 typography closed vocabulary check
      if (definition.id === "brief-v2" && key === "typography") {
        if (!(TYPOGRAPHY_OPTIONS as readonly string[]).includes(value)) {
          errors.push({ path: key, message: `Field "${field.label}" has invalid value` });
        }
      }
    } else if (field.type === "json") {
      // json fields are expected to be arrays for V2
      if (!Array.isArray(value)) {
        errors.push({ path: key, message: `Field "${field.label}" must be an array` });
        continue;
      }
      // Per-field bounds and item validation
      if (key === "visualPreferences") {
        if (value.length > V2_VISUAL_PREFERENCES_MAX) {
          errors.push({ path: key, message: `Field "${field.label}" exceeds maximum of ${V2_VISUAL_PREFERENCES_MAX} items` });
        }
        for (const item of value) {
          if (typeof item !== "string" || !(VISUAL_PREFERENCES as readonly string[]).includes(item)) {
            errors.push({ path: key, message: `Field "${field.label}" has invalid value: ${String(item)}` });
            break;
          }
        }
      } else if (key === "palette") {
        if (value.length < V2_PALETTE_MIN || value.length > V2_PALETTE_MAX) {
          errors.push({
            path: key,
            message: `Field "${field.label}" must have between ${V2_PALETTE_MIN} and ${V2_PALETTE_MAX} items`,
          });
        }
        for (const item of value) {
          if (typeof item !== "string" || !isValidPaletteValue(item)) {
            errors.push({ path: key, message: `Field "${field.label}" has invalid palette value: ${String(item)}` });
            break;
          }
        }
      } else if (key === "references") {
        if (value.length > V2_REFERENCES_MAX) {
          errors.push({ path: key, message: `Field "${field.label}" exceeds maximum of ${V2_REFERENCES_MAX} items` });
        }
        for (const item of value) {
          if (typeof item !== "string") {
            errors.push({ path: key, message: `Field "${field.label}" must be strings` });
            break;
          }
          if (item.length > V2_REFERENCES_URL_MAX) {
            errors.push({ path: key, message: `Field "${field.label}" URL exceeds maximum length` });
            break;
          }
          if (!isHttpsUrl(item)) {
            errors.push({ path: key, message: `Field "${field.label}" must be https URLs` });
            break;
          }
        }
      } else if (key === "desiredElements" || key === "avoidElements") {
        const max = key === "desiredElements" ? V2_DESIRED_ELEMENTS_MAX : V2_AVOID_ELEMENTS_MAX;
        if (value.length > max) {
          errors.push({ path: key, message: `Field "${field.label}" exceeds maximum of ${max} items` });
        }
        for (const item of value) {
          if (typeof item !== "string") {
            errors.push({ path: key, message: `Field "${field.label}" must be strings` });
            break;
          }
          if (item.length > V2_ELEMENT_ITEM_MAX) {
            errors.push({ path: key, message: `Field "${field.label}" item exceeds maximum length of ${V2_ELEMENT_ITEM_MAX}` });
            break;
          }
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validate a brief save — enforces content boundaries PLUS required fields
 * (title and summary are required at save time for V1 and V2).
 * For V2, uses field catalog validation; also runs strict Zod for extra safety.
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

  // Content validation (unknown fields, max lengths, vocabularies)
  const contentResult = validateBriefContent(content, definition);
  errors.push(...contentResult.errors);

  // For V2, also run strict Zod to catch type mismatches not covered above
  if ((definition.id === "brief-v2" || definition.id === "brief-v3") && errors.length === 0) {
    const parsed = definition.id === "brief-v3"
      ? ProjectBriefContentSchemaV3.safeParse(content)
      : ProjectBriefContentSchemaV2.safeParse(content);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const path = issue.path.join(".") || "content";
        // Avoid duplicating errors already reported
        if (!errors.some((e) => e.path === path)) {
          errors.push({ path, message: issue.message });
        }
      }
    }
  }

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
