/**
 * Zod validation schemas for the project brief collaboration server actions.
 *
 * This module deliberately has NO server-action ("use server") directive:
 * Next.js 16 requires a server-action module to export ONLY async functions,
 * so synchronous value exports — here, the Zod schema objects — must live in a
 * plain module that the action files under src/lib/actions/ import from.
 *
 * SDD: novi-project-brief-collaboration — build-gate fix (PRs #67/#68/#69):
 * previously these schemas were exported from the individual "use server"
 * action modules (create-project.ts, project-brief.ts, project-tasks.ts,
 * project-implementations.ts), which Vercel/Turbopack rejects at build time.
 * The z.infer<> type aliases stay in the action files (types are erased at
 * build time and are allowed in a server-action module); only the runtime
 * schema constants live here.
 *
 * 072-client-onboarding PR1: strict server+client boundaries for V2. All
 * top-level action schemas are now strict(); BriefV2ContentSchema provides
 * the closed-vocabulary/limits boundary for V2 content.
 */

import { z } from "zod";
import { ProjectModeSchema } from "@/lib/project-mode";
import {
  VISUAL_PREFERENCES,
  PALETTE_TOKENS,
  TYPOGRAPHY_OPTIONS,
  V2_VISUAL_PREFERENCES_MAX,
  V2_PALETTE_MIN,
  V2_PALETTE_MAX,
  V2_REFERENCES_MAX,
  V2_REFERENCES_URL_MAX,
  V2_DESIRED_ELEMENTS_MAX,
  V2_AVOID_ELEMENTS_MAX,
  V2_ELEMENT_ITEM_MAX,
  V2_FREE_STYLE_MAX,
} from "./definition";

// ── Project + Brief creation (create-project.ts) ───────────────────────────

export const CreateBriefSchema = z
  .object({
    projectId: z.uuid("Invalid project ID"),
    definitionId: z.string().min(1, "Definition ID is required"),
    definitionVersion: z.number().int().positive("Definition version must be positive"),
    title: z.string().min(1, "Title is required").max(200),
    summary: z.string().min(1, "Summary is required").max(2000),
    content: z.record(z.string(), z.unknown()).default({}),
  })
  .strict();

export const BriefUpdatePayloadSchema = z
  .object({
    title: z.string().min(1, "Title is required").max(200),
    summary: z.string().min(1, "Summary is required").max(2000),
    content: z.record(z.string(), z.unknown()).default({}),
    expectedRevision: z.number().int().nonnegative("Revision must be non-negative"),
  })
  .strict();

/** Schema for atomic project+brief creation. */
export const CreateProjectWithBriefSchema = z
  .object({
    customerId: z.string().min(1, "Customer ID is required"),
    orderId: z.string().min(1, "Order ID is required"),
    packageId: z.string().min(1, "Package ID is required"),
    projectMode: ProjectModeSchema.default("shared-runtime"),
    templateId: z.string().uuid("Template ID is invalid").optional(),
    slug: z.string().min(1, "Slug is required").max(200),
    formAnswers: z.record(z.string(), z.unknown()).default({}),
    briefTitle: z.string().min(1, "Brief title is required").max(200),
    briefSummary: z.string().min(1, "Brief summary is required").max(2000),
    briefContent: z.record(z.string(), z.unknown()).default({}),
    operationalReason: z.string().trim().min(10, "Operational reason must be at least 10 characters").max(500),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.projectMode === "legacy-template" && !value.templateId) {
      ctx.addIssue({ code: "custom", path: ["templateId"], message: "Template ID is required for legacy projects" });
    }
    if (value.projectMode === "shared-runtime" && value.templateId) {
      ctx.addIssue({ code: "custom", path: ["templateId"], message: "Shared Runtime projects cannot select a template" });
    }
  });

// ── V2 strict content boundary (server+client, 072-client-onboarding) ──────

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

/**
 * Strict V2 brief content schema — the server+client boundary for
 * `project_briefs.content` when `definitionId=brief-v2`.
 * Rejects unknown fields, bad types, overlong values, excess items, and
 * closed-vocabulary violations. Used on both client (RHF resolver) and server
 * (validateBriefSave fallback).
 */
export const BriefV2ContentSchema = z
  .object({
    title: z.string().min(1).max(200),
    summary: z.string().min(1).max(2000),
    visualPreferences: z
      .array(z.enum(VISUAL_PREFERENCES as unknown as [string, ...string[]]))
      .max(V2_VISUAL_PREFERENCES_MAX)
      .optional(),
    palette: z
      .array(z.string().refine(isValidPaletteValue, { message: "Palette value must be hex or allowed token" }))
      .min(V2_PALETTE_MIN)
      .max(V2_PALETTE_MAX)
      .optional(),
    typography: z.enum(TYPOGRAPHY_OPTIONS as unknown as [string, ...string[]]).optional(),
    references: z
      .array(
        z
          .string()
          .max(V2_REFERENCES_URL_MAX)
          .refine(isHttpsUrl, { message: "Reference must be https URL" }),
      )
      .max(V2_REFERENCES_MAX)
      .optional(),
    desiredElements: z.array(z.string().max(V2_ELEMENT_ITEM_MAX)).max(V2_DESIRED_ELEMENTS_MAX).optional(),
    avoidElements: z.array(z.string().max(V2_ELEMENT_ITEM_MAX)).max(V2_AVOID_ELEMENTS_MAX).optional(),
    freeStyle: z.string().max(V2_FREE_STYLE_MAX).optional(),
  })
  .strict();

/**
 * Strict V2 brief creation schema — validates `content` against
 * BriefV2ContentSchema's field set. Top-level is strict; content is strictly
 * validated when definitionId is brief-v2.
 */
export const CreateBriefV2Schema = z
  .object({
    projectId: z.uuid("Invalid project ID"),
    definitionId: z.literal("brief-v2"),
    definitionVersion: z.literal(2),
    title: z.string().min(1, "Title is required").max(200),
    summary: z.string().min(1, "Summary is required").max(2000),
    content: BriefV2ContentSchema.partial().strict().default({}),
  })
  .strict()
  .superRefine((data, ctx) => {
    const contentWithBase = { title: data.title, summary: data.summary, ...data.content };
    const parsed = BriefV2ContentSchema.safeParse(contentWithBase);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({
          code: "custom",
          path: ["content", ...issue.path],
          message: issue.message,
        });
      }
    }
  });

// ── Status transition (project-brief.ts) ───────────────────────────────────

export const ProjectStatusTransitionSchema = z
  .object({
    projectId: z.uuid("Invalid project ID"),
    // Shape-only at the boundary: the lifecycle validator (transitionError) is
    // the authority on allowed statuses — it rejects `published` and unknown
    // values with a specific, user-facing message (INVALID_TRANSITION).
    targetStatus: z.string().min(1, "Target status is required"),
  })
  .strict();

// ── Project tasks (project-tasks.ts) ───────────────────────────────────────

const TASK_TITLE_MAX = 200;
const TASK_DESCRIPTION_MAX = 2000;
const TASK_STATUSES = ["pending", "in_progress", "done", "cancelled"] as const;

export const CreateProjectTaskSchema = z
  .object({
    projectId: z.uuid("Invalid project ID"),
    title: z.string().min(1, "Title is required").max(TASK_TITLE_MAX),
    description: z
      .string()
      .max(TASK_DESCRIPTION_MAX, "Description is too long")
      .optional()
      .nullable(),
    assigneeUserId: z.uuid("Invalid assignee ID").optional().nullable(),
  })
  .strict();

export const UpdateProjectTaskSchema = z
  .object({
    title: z.string().min(1, "Title is required").max(TASK_TITLE_MAX).optional(),
    description: z
      .string()
      .max(TASK_DESCRIPTION_MAX, "Description is too long")
      .optional()
      .nullable(),
    status: z.enum(TASK_STATUSES, { message: "Invalid task status" }).optional(),
    assigneeUserId: z.uuid("Invalid assignee ID").optional().nullable(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update" });

// ── Implementation metadata (project-implementations.ts) ───────────────────

const IMPLEMENTATION_KINDS = ["astro", "novi"] as const;

export const CreateImplementationSchema = z
  .object({
    projectId: z.uuid("Invalid project ID"),
    kind: z.enum(IMPLEMENTATION_KINDS, { message: "Invalid implementation kind" }),
    routeRef: z.string().optional().nullable(),
    deploymentRef: z.string().optional().nullable(),
  })
  .strict();
