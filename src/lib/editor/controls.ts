import type { ControlType, FieldDefinition } from "@/lib/editor/definitions";
import type { InvitationConfig } from "@/lib/validation/invitation";
import { commitFieldValue, readAtPath, resolveFieldValue } from "./fieldValues";

/**
 * CONTROL_BEHAVIOR — the pure per-control table (design decision 4).
 *
 * Record<ControlType, {inputType, resolve, commit}>: every control's value
 * semantics live here as data + pure functions, so DefinitionField is the ONE
 * component that switches on control type — and it only switches on rendering
 * (inputType), never on value logic. All entries share the generic
 * resolve/commit primitives except color (needs a valid #rrggbb for the
 * native picker) and toggle (boolean semantics, never truthy strings).
 */

export type ControlBehavior = {
  /** HTML element mapping consumed by DefinitionField (the only render switch). */
  inputType: "text" | "textarea" | "date" | "time" | "color" | "checkbox" | "select";
  /** Config → display value for the input. */
  resolve: (config: InvitationConfig, field: FieldDefinition) => string | boolean;
  /** Raw input value → config value ("" → null iff field.nullable). */
  commit: (field: FieldDefinition, raw: string | boolean) => string | boolean | null;
};

/** Color inputs require a well-formed value — neutral swatch when nothing resolves. */
function resolveColorValue(config: InvitationConfig, field: FieldDefinition): string {
  const value = resolveFieldValue(config, field);
  return value !== "" ? value : "#000000";
}

/** Toggle display: real booleans only — a missing/undefined value is off. */
function resolveToggleValue(config: InvitationConfig, field: FieldDefinition): boolean {
  const value = readAtPath(config, field.path);
  return typeof value === "boolean" ? value : false;
}

export const CONTROL_BEHAVIOR: Record<ControlType, ControlBehavior> = {
  text: { inputType: "text", resolve: resolveFieldValue, commit: commitFieldValue },
  textarea: { inputType: "textarea", resolve: resolveFieldValue, commit: commitFieldValue },
  date: { inputType: "date", resolve: resolveFieldValue, commit: commitFieldValue },
  time: { inputType: "time", resolve: resolveFieldValue, commit: commitFieldValue },
  // hero.image is a URL text input today (Storage upload lives in the gallery panel)
  image: { inputType: "text", resolve: resolveFieldValue, commit: commitFieldValue },
  color: { inputType: "color", resolve: resolveColorValue, commit: commitFieldValue },
  toggle: { inputType: "checkbox", resolve: resolveToggleValue, commit: commitFieldValue },
  // String-enum dropdown (machinery-only in Opción A — zero field instances):
  // shares the generic resolve/commit; rendering branches on control === "select".
  select: { inputType: "select", resolve: resolveFieldValue, commit: commitFieldValue },
};
