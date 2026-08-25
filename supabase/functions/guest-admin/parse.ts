// Pure line parser for the `guest-admin` Edge Function (external Astro
// organizer API). SELF-CONTAINED copy of src/lib/guest-rsvp/bulk-parse.ts
// (separator logic + cupos + treatment) — Deno-free (no zod, no Deno globals)
// so it can be unit tested with vitest and imported by the Deno entry without
// app imports.
//
// One guest per line: `nombre <sep> campo <sep> tratamiento` — up to TWO
// optional segments after the name:
//   - campo: an email (contains `@`, light format check), a phone (starts
//     with +/digit, >=3 chars, non-digit-only) or cupos 1..999 (bare digits)
//   - tratamiento (THIRD segment): `a|d|fam|grupo` (case-insensitive, stored
//     lowercase); NULL = the frontend infers
// The field is OPTIONAL: a name-only line gets cupos=1 and no treatment.
// Invalid lines report a per-row error and parsing continues — never a
// partial throw.
//
// Separator priority for a segment (split at the FIRST separator of the first
// matching type): `;` > `|` > tab > `,` (ONLY when the text after the comma
// is a pure integer — then it means cupos; otherwise the comma stays in the
// segment, protecting "Apellido, Nombre"). `, N` with pure digits means
// cupos intent even out of range: the split happens and the range validation
// below produces the "Cupos inválido" error.

export interface GuestParseError {
  /** 1-based line number in the textarea. */
  line: number;
  message: string;
}

export interface GuestItem {
  name: string;
  email?: string;
  phone?: string;
  cupos: number;
  treatment?: string;
}

export interface GuestParseResult {
  items: GuestItem[];
  errors: GuestParseError[];
}

const NAME_MAX = 120;
const FIELD_INVALID_MESSAGE =
  "Campo inválido: debe ser un email, teléfono o cupos (entero 1-999)";
const TREATMENT_INVALID_MESSAGE =
  "Tratamiento inválido: debe ser a, d, fam o grupo";

// Phone minimum ({2,} after the leading +/digit = 3 chars total) aligns with
// the guests table CHECK (3..160). Bare digits are cupos, never a phone.
const PHONE_REGEX = /^[+\d][\d\s().-]{2,}$/;
const CUPOS_REGEX = /^\d+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CUPOS_MIN = 1;
const CUPOS_MAX = 999;

// Salutation keys (migration 20260825000006) — column CHECK enforces the same.
const TREATMENTS = ["a", "d", "fam", "grupo"] as const;

function isEmailLike(field: string): boolean {
  return field.includes("@");
}

/** Priority separator scan — returns [before, after]; see priority comment. */
function splitSegments(segment: string): [string, string] {
  for (const sep of [";", "|", "\t"]) {
    const idx = segment.indexOf(sep);
    if (idx !== -1) {
      return [segment.slice(0, idx).trim(), segment.slice(idx + 1).trim()];
    }
  }
  const commaIdx = segment.indexOf(",");
  if (commaIdx !== -1) {
    const after = segment.slice(commaIdx + 1).trim();
    if (CUPOS_REGEX.test(after)) {
      return [segment.slice(0, commaIdx).trim(), after];
    }
  }
  return [segment, ""];
}

export function parseGuestLinesWithCupos(textarea: string): GuestParseResult {
  const items: GuestItem[] = [];
  const errors: GuestParseError[] = [];

  textarea.split(/\r?\n/).forEach((rawLine, index) => {
    const line = index + 1;
    const trimmed = rawLine.trim();
    if (!trimmed) return; // blank lines are skipped silently

    // First separator: name | rest. Second separator (same priority): field | treatment.
    const [name, rest] = splitSegments(trimmed);
    const [field, rawTreatment] = rest ? splitSegments(rest) : ["", ""];

    if (!name) {
      errors.push({ line, message: "Falta el nombre del invitado" });
      return;
    }
    if (name.length > NAME_MAX) {
      errors.push({
        line,
        message: `El nombre no puede superar los ${NAME_MAX} caracteres`,
      });
      return;
    }

    const item: GuestItem = { name, cupos: 1 };
    if (field) {
      if (isEmailLike(field)) {
        if (!EMAIL_REGEX.test(field)) {
          errors.push({ line, message: "Email inválido" });
          return;
        }
        item.email = field;
      } else if (CUPOS_REGEX.test(field)) {
        const cupos = Number(field);
        if (!Number.isSafeInteger(cupos) || cupos < CUPOS_MIN || cupos > CUPOS_MAX) {
          errors.push({
            line,
            message: `Cupos inválido: debe ser un entero entre ${CUPOS_MIN} y ${CUPOS_MAX}`,
          });
          return;
        }
        item.cupos = cupos;
      } else if (!PHONE_REGEX.test(field)) {
        errors.push({ line, message: FIELD_INVALID_MESSAGE });
        return;
      } else {
        item.phone = field;
      }
    }
    if (rawTreatment) {
      const treatment = rawTreatment.toLowerCase();
      if (!(TREATMENTS as readonly string[]).includes(treatment)) {
        errors.push({ line, message: TREATMENT_INVALID_MESSAGE });
        return;
      }
      item.treatment = treatment;
    }

    items.push(item);
  });

  return { items, errors };
}