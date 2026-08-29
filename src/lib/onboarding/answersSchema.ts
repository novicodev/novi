import { z } from "zod";
import { EVENT_TYPES } from "./types";
import type { AnswersTree, EventFormDefinition, FormField } from "./types";
import { baseEventFormDefinition, eventTypeDeltas, mergeFormDefinitions } from "./registry";

/**
 * Permissive answers schema (R5, design D6).
 *
 * EVERY key optional — required-ness is UX per section (client-side
 * `safeParse` at advance); a field hidden by capabilities never appears in the
 * tree, so its absence must NEVER block server validation. When a key IS
 * present it is STRICT: trimmed, length-capped, markup-free; `guestCount`
 * matches `/^\d{1,5}$/`; dates are real calendar dates; times are HH:mm; toggles
 * are booleans; select values come from the field's options.
 *
 * `buildAnswersSchema(def)` derives the object shape from a definition.
 * `EventFormAnswersSchema` covers the registry SUPER-set (base + all deltas)
 * plus the `type` answer key, so every legitimate wizard tree parses and
 * unknown junk keys are stripped deterministically.
 */

function noMarkup(value: string): boolean {
  return !/[<>]/.test(value);
}

function validCalendarDate(value: string): boolean {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const GUEST_COUNT_PATTERN = /^\d{1,5}$/;

/**
 * Per-control value schema (strict when present). `guestCount` is the one
 * id-special-cased field (R5 / task 1.8): digits only, 1–5 chars.
 */
function fieldSchema(field: FormField): z.ZodType {
  if (field.id === "guestCount") {
    return z
      .string()
      .trim()
      .regex(GUEST_COUNT_PATTERN, "Invitados inválido")
      .optional();
  }

  switch (field.control) {
    case "text":
    case "textarea":
      return z
        .string()
        .trim()
        .max(field.maxLength ?? 200, "Texto demasiado largo")
        .refine(noMarkup, "Texto inválido")
        .optional();
    case "date":
      return z
        .string()
        .regex(DATE_PATTERN, "Fecha inválida")
        .refine(validCalendarDate, "Fecha inválida")
        .optional();
    case "time":
      return z.string().regex(TIME_PATTERN, "Hora inválida").optional();
    case "select":
      if (field.options && field.options.length > 0) {
        const values = field.options.map((o) => o.value);
        return z.enum(values as [string, ...string[]]).optional();
      }
      return z.string().trim().max(100).optional();
    case "toggle":
      return z.boolean().optional();
  }
}

/** Build a permissive answers schema from any definition (pure). */
export function buildAnswersSchema(def: EventFormDefinition): z.ZodType<AnswersTree> {
  const shape: Record<string, z.ZodType> = {
    // `type` is answered by the shell's type screen, not a definition field
    // (design D2) — but it IS a first-class answer key the transform consumes.
    type: z.enum(EVENT_TYPES).optional(),
  };
  for (const section of def.sections) {
    for (const field of section.fields) {
      shape[field.id] = fieldSchema(field);
    }
  }
  return z.object(shape) as z.ZodType<AnswersTree>;
}

/** Registry super-set schema: base + every registered delta (boda today). */
export const EventFormAnswersSchema = buildAnswersSchema(
  mergeFormDefinitions(baseEventFormDefinition, ...Object.values(eventTypeDeltas)),
);