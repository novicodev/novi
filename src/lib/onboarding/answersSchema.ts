import { z } from "zod";
import { isGoogleMapsUrl } from "@/lib/forms/maps";
import { completePhone } from "@/lib/forms/phone";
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

function validHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Per-control value schema. `guestCount` is the one id-special-cased field
 * (R5 / task 1.8): digits only, 1–5 chars.
 *
 * `fieldSchema(field)` is PERMISSIVE (D6): strict when present, never
 * required — an empty-string answer still parses (the wizard's unfilled
 * optional fields submit "" and must not be rejected). `requiredFieldSchema`
 * adds the `required` UX (min-1 after trim) that the wizard's per-section
 * manual `safeParse` enforces at advance — the server schema stays permissive.
 */
function baseFieldSchema(field: FormField, required: boolean): z.ZodType {
  // zod v4: `{ error }` customizes the TYPE-level error (missing key /
  // wrong type) so a required field reports the friendly UX message for both
  // "absent" and "empty" (min-1 after trim handles the latter).
  const typeError = required ? { error: "Campo obligatorio" as const } : undefined;

  if (field.id === "guestCount" || field.id === "xvGuestCount") {
    return z
      .string()
      .trim()
      .regex(GUEST_COUNT_PATTERN, "Invitados inválido");
  }

  // Controls of the capture view. The stored contract below stays permissive,
  // so that answers saved before them can still be read and corrected.
  if (field.control === "phone" || field.control === "maps") {
    let schema = z.string(typeError).trim().max(field.maxLength ?? 200, field.control === "maps" ? "Enlace demasiado largo" : "Texto demasiado largo");
    if (required) schema = schema.min(1, "Campo obligatorio");
    return field.control === "maps"
      ? schema.refine((value) => !value || isGoogleMapsUrl(value), "Este enlace no es de Google Maps. Copia el que aparece al tocar Compartir.")
      : schema.refine((value) => !value || completePhone(value) !== null, "Escribe el número con el indicativo del país, por ejemplo +57 300 123 4567.");
  }

  if (field.id === "transportMapsUrl") return z.string(typeError).trim().max(500).refine(isGoogleMapsUrl, "Usa un enlace de Google Maps https válido");

  if (["ceremonyMapsUrl", "receptionMapsUrl", "mapsUrl"].includes(field.id)) {
    return z.string(typeError).trim().max(500, "Enlace demasiado largo").refine(validHttpsUrl, "Usa un enlace https válido");
  }

  if (field.id === "giftRegistryUrl") {
    return z.string(typeError).trim().max(500, "Enlace demasiado largo").refine(validHttpsUrl, "Pega el enlace completo, el que empieza por https://");
  }

  switch (field.control) {
    case "text":
    case "textarea":
    case "color-choice": {
      let schema = z
        .string(typeError)
        .trim()
        .max(field.maxLength ?? 200, "Texto demasiado largo")
        .refine(noMarkup, "Texto inválido");
      if (required) schema = schema.min(1, "Campo obligatorio");
      return schema;
    }
    case "picture-choice": {
      const values = new Set(field.options?.map((option) => option.value)), limit = field.maxChoices ?? values.size;
      let schema = z.string(typeError).trim().max(field.maxLength ?? 200, "Texto demasiado largo").refine((value) => {
        const chosen = value ? value.split("|") : [];
        return chosen.every((item) => values.has(item)) && new Set(chosen).size === chosen.length;
      }, "Opción inválida").refine((value) => value.split("|").length <= limit, `Escojan máximo ${limit}`);
      if (required) schema = schema.min(1, "Campo obligatorio");
      return schema;
    }
    case "date":
      return z
        .string(typeError)
        .regex(DATE_PATTERN, "Fecha inválida")
        .refine(validCalendarDate, "Fecha inválida");
    case "time":
      return z.string(typeError).regex(TIME_PATTERN, "Hora inválida");
    case "select":
    case "segmented":
      if (field.allowLegacyValue) return z.string(typeError).trim().max(field.maxLength ?? 200, "Texto demasiado largo").refine(noMarkup, "Texto inválido");
      if (field.options && field.options.length > 0) {
        const values = field.options.map((o) => o.value);
        return z.enum(values as [string, ...string[]], typeError as never);
      }
      return z.string(typeError).trim().max(100);
    case "visual-choice":
      if (field.allowLegacyValue) {
        let schema = z
          .string(typeError)
          .trim()
          .max(field.maxLength ?? 200, "Texto demasiado largo")
          .refine(noMarkup, "Texto inválido");
        if (required) schema = schema.min(1, "Campo obligatorio");
        return schema;
      }
      if (field.options && field.options.length > 0) {
        const values = field.options.map((option) => option.value);
        return z.enum(values as [string, ...string[]], typeError as never);
      }
      return z.string(typeError).trim().max(field.maxLength ?? 200);
    case "toggle":
      return z.boolean(typeError);
  }
}

/** Permissive per-field schema (strict when present, never required) — D6. */
export function fieldSchema(field: FormField): z.ZodType {
  return baseFieldSchema(field, false).optional();
}

/** Required per-field schema for the wizard's per-section UX (D6, WU-2). */
export function requiredFieldSchema(field: FormField): z.ZodType {
  return baseFieldSchema(field, true);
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

/** Build the submission schema from the evaluator's reachable field set. */
export function buildReachableAnswersSchema(
  def: EventFormDefinition,
  reachableFieldIds: readonly string[],
): z.ZodType<AnswersTree> {
  const reachable = new Set(reachableFieldIds);
  return buildAnswersSchema({
    ...def,
    sections: def.sections.map((section) => ({
      ...section,
      fields: section.fields.filter((field) => reachable.has(field.id)),
    })),
  });
}

/** Registry super-set schema: base + every registered delta (boda today). */
export const EventFormAnswersSchema = buildAnswersSchema(
  mergeFormDefinitions(baseEventFormDefinition, ...Object.values(eventTypeDeltas)),
);
