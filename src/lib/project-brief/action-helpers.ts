/**
 * Pure action helpers shared by the project brief collaboration server
 * actions.
 *
 * This module deliberately has NO server-action directive at the top of the
 * file: Next.js requires a server-action ("use server") module to export ONLY
 * async functions, so these synchronous helpers (brief validation, activity
 * metadata bounds, asset path containment) and their constants live here and
 * are imported by the action modules under src/lib/actions/.
 *
 * SDD: novi-project-brief-collaboration — build-gate fix (PRs #67/#68/#69):
 * previously these helpers were exported from create-project.ts (a server
 * action module), which Vercel/Turbopack rejects at build time (a server
 * action module may not export non-async functions). Moving them here keeps
 * the server action modules clean while preserving the shared behavior and
 * its tests.
 */

import {
  resolveDefinition,
  validateBriefSave,
} from "@/lib/project-brief/definition";
import type { BriefCreateInput, BriefUpdatePayload } from "@/lib/actions/create-project";

// ── Constants ──────────────────────────────────────────────────────────────

/** Metadata keys that must never appear in activity entries. */
export const FORBIDDEN_METADATA_KEYS = new Set([
  "password",
  "token",
  "secret",
  "ssn",
  "credit_card",
  "authorization",
  "api_key",
  "access_token",
  "refresh_token",
]);

/** Maximum serialized metadata size in bytes (10 KB). */
export const MAX_METADATA_BYTES = 10_000;

// ── Brief validation ───────────────────────────────────────────────────────

/**
 * Validate a brief creation input against its definition.
 * Returns field-level errors when validation fails.
 */
export function validateBriefForCreate(input: BriefCreateInput): {
  valid: boolean;
  errors: Array<{ path: string; message: string }>;
} {
  const def = resolveDefinition(input.definitionId, input.definitionVersion);
  if (!def) {
    return {
      valid: false,
      errors: [{ path: "definitionId", message: "Unknown or unavailable brief definition" }],
    };
  }
  const content = { title: input.title, summary: input.summary, ...input.content };
  const result = validateBriefSave(content, def);
  return { valid: result.valid, errors: result.errors };
}

/**
 * Validate a brief update payload against the stored definition.
 * Reads definition_id/definition_version from the DB row — never hardcoded.
 */
export function validateBriefForUpdate(
  payload: BriefUpdatePayload,
  storedDefinitionId: string,
  storedDefinitionVersion: number,
): {
  valid: boolean;
  errors: Array<{ path: string; message: string }>;
} {
  const def = resolveDefinition(storedDefinitionId, storedDefinitionVersion);
  if (!def) {
    return {
      valid: false,
      errors: [{ path: "definitionId", message: "Brief definition unavailable" }],
    };
  }
  const content = { title: payload.title, summary: payload.summary, ...payload.content };
  const result = validateBriefSave(content, def);
  return { valid: result.valid, errors: result.errors };
}

// ── Activity metadata ──────────────────────────────────────────────────────

export interface ActivityEntry {
  event_type: string;
  metadata: Record<string, unknown>;
  occurred_at: string;
}

/**
 * Build an activity metadata entry for append-only logging.
 * Strips forbidden keys (secrets, credentials, PII) and enforces size limits.
 */
export function buildActivityMetadata(
  eventType: string,
  metadata?: Record<string, unknown>,
): ActivityEntry {
  if (!metadata) {
    return {
      event_type: eventType,
      metadata: {},
      occurred_at: new Date().toISOString(),
    };
  }

  // Strip forbidden keys
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (!FORBIDDEN_METADATA_KEYS.has(key.toLowerCase())) {
      cleaned[key] = value;
    }
  }

  // Enforce size limit
  const serialized = JSON.stringify(cleaned);
  if (serialized.length > MAX_METADATA_BYTES) {
    throw new Error(
      `Activity metadata exceeds maximum size of ${MAX_METADATA_BYTES} bytes`,
    );
  }

  return {
    event_type: eventType,
    metadata: cleaned,
    occurred_at: new Date().toISOString(),
  };
}

// ── RPC error mapping (project tasks) ──────────────────────────────────────

export type TaskRpcErrorCode = "NOT_FOUND" | "VALIDATION_ERROR" | "DB_ERROR";

/**
 * Map a `mutate_project_task` RPC failure message to a stable action code.
 * The RPC raises with user-facing messages (fail closed); the action layer
 * surfaces the same code a two-statement implementation would have returned.
 * Unknown messages default to DB_ERROR (never a false success).
 */
export function taskRpcErrorCode(message: string): TaskRpcErrorCode {
  const m = message.toLowerCase();
  if (m.includes("not found")) return "NOT_FOUND";
  if (
    m.includes("required") ||
    m.includes("invalid") ||
    m.includes("too long") ||
    m.includes("nothing to update")
  ) {
    return "VALIDATION_ERROR";
  }
  return "DB_ERROR";
}

// ── Path containment ───────────────────────────────────────────────────────

/**
 * Validate that an asset storage path is contained within the project prefix.
 * Prevents path traversal and cross-project access.
 */
export function validateAssetPath(projectId: string, storagePath: string): boolean {
  // Normalize: strip leading slashes, reject traversal
  const normalized = storagePath.replace(/^\/+/, "");
  if (normalized.includes("..")) return false;
  // Path must start with the project ID prefix
  return normalized.startsWith(`${projectId}/`);
}