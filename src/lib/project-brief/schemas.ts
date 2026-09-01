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
 */

import { z } from "zod";

// ── Project + Brief creation (create-project.ts) ───────────────────────────

export const CreateBriefSchema = z.object({
  projectId: z.uuid("Invalid project ID"),
  definitionId: z.string().min(1, "Definition ID is required"),
  definitionVersion: z.number().int().positive("Definition version must be positive"),
  title: z.string().min(1, "Title is required").max(200),
  summary: z.string().min(1, "Summary is required").max(2000),
  content: z.record(z.string(), z.unknown()).default({}),
});

export const BriefUpdatePayloadSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  summary: z.string().min(1, "Summary is required").max(2000),
  content: z.record(z.string(), z.unknown()).default({}),
  expectedRevision: z.number().int().nonnegative("Revision must be non-negative"),
});

/** Schema for atomic project+brief creation. */
export const CreateProjectWithBriefSchema = z.object({
  customerId: z.string().min(1, "Customer ID is required"),
  orderId: z.string().min(1, "Order ID is required"),
  packageId: z.string().min(1, "Package ID is required"),
  templateId: z.string().min(1, "Template ID is required"),
  slug: z.string().min(1, "Slug is required").max(200),
  formAnswers: z.record(z.string(), z.unknown()).default({}),
  briefTitle: z.string().min(1, "Brief title is required").max(200),
  briefSummary: z.string().min(1, "Brief summary is required").max(2000),
  briefContent: z.record(z.string(), z.unknown()).default({}),
});

// ── Status transition (project-brief.ts) ───────────────────────────────────

export const ProjectStatusTransitionSchema = z.object({
  projectId: z.uuid("Invalid project ID"),
  // Shape-only at the boundary: the lifecycle validator (transitionError) is
  // the authority on allowed statuses — it rejects `published` and unknown
  // values with a specific, user-facing message (INVALID_TRANSITION).
  targetStatus: z.string().min(1, "Target status is required"),
});

// ── Project tasks (project-tasks.ts) ───────────────────────────────────────

const TASK_TITLE_MAX = 200;
const TASK_DESCRIPTION_MAX = 2000;
const TASK_STATUSES = ["pending", "in_progress", "done", "cancelled"] as const;

export const CreateProjectTaskSchema = z.object({
  projectId: z.uuid("Invalid project ID"),
  title: z.string().min(1, "Title is required").max(TASK_TITLE_MAX),
  description: z
    .string()
    .max(TASK_DESCRIPTION_MAX, "Description is too long")
    .optional()
    .nullable(),
  assigneeUserId: z.uuid("Invalid assignee ID").optional().nullable(),
});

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
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update" });

// ── Implementation metadata (project-implementations.ts) ───────────────────

const IMPLEMENTATION_KINDS = ["astro", "novi"] as const;

export const CreateImplementationSchema = z.object({
  projectId: z.uuid("Invalid project ID"),
  kind: z.enum(IMPLEMENTATION_KINDS, { message: "Invalid implementation kind" }),
  routeRef: z.string().optional().nullable(),
  deploymentRef: z.string().optional().nullable(),
});
