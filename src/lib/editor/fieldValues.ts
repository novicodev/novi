import type { FieldDefinition, FieldPath } from "@/lib/editor/definitions";
import type { InvitationConfig } from "@/lib/validation/invitation";

/**
 * Field value semantics (spec: schema-driven-editor — Field Value Semantics).
 *
 * Pure functions so generation is hermetically testable (node-env, no DOM):
 * display resolution walks field.path → field.fallbackKey → field.displayFallback,
 * and commit coerces "" → null exactly when the field's `nullable` flag is set —
 * matching the hand-written editor it replaces (`e.target.value || null` for
 * nullable fields, raw value for event.name/hero.title), so the JSON-deep-equal
 * isDirty check stays sound on untouched load and after clearing a field.
 */

/** Raw value at a one-level "section.key" path — null-safe through optional sections (intro). */
export function readAtPath(
  config: InvitationConfig,
  path: FieldPath
): unknown {
  const dot = path.indexOf(".");
  // Bare root scalars (RootScalarPath — musicUrl) read the config root directly.
  if (dot < 0) return config[path as keyof InvitationConfig];
  if (dot === 0) return undefined; // defensive: FieldPath has no leading-dot values
  const section = config[path.slice(0, dot) as keyof InvitationConfig];
  if (section == null || typeof section !== "object") return undefined;
  return (section as Record<string, unknown>)[path.slice(dot + 1)];
}

/**
 * Display value for string-ish inputs: direct value → fallbackKey (display-only
 * cross-field default, e.g. countdown.targetDate ← event.date) → displayFallback
 * literal (color swatches) → "".
 */
export function resolveFieldValue(
  config: InvitationConfig,
  field: FieldDefinition
): string {
  const direct = readAtPath(config, field.path);
  if (typeof direct === "string" && direct !== "") return direct;
  if (field.fallbackKey) {
    const fallback = readAtPath(config, field.fallbackKey);
    if (typeof fallback === "string" && fallback !== "") return fallback;
  }
  return field.displayFallback ?? "";
}

/**
 * Raw input → config value: "" coerces to null exactly when field.nullable
 * (event.name/hero.title are non-nullable — commit raw); everything else
 * passes through (booleans, picked colors, non-empty strings).
 */
export function commitFieldValue(
  field: FieldDefinition,
  raw: string | boolean
): string | boolean | null {
  if (raw === "" && field.nullable) return null;
  return raw;
}

/**
 * Select machinery (control:"select" — Opción A, zero field instances).
 * Pure, DOM-free: returns the declared string-enum options plus the current
 * display value (via the generic resolver) and the placeholder, so the
 * DefinitionField `<select>` branch needs no value logic of its own.
 */
export function resolveSelectOptions(
  field: FieldDefinition,
  config: InvitationConfig
): {
  options: { label: string; value: string }[];
  value: string;
  placeholder: string | undefined;
} {
  return {
    options: field.options ?? [],
    value: resolveFieldValue(config, field),
    placeholder: field.placeholder,
  };
}
