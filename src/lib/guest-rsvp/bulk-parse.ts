// Bulk-parse of the admin mint textarea (MVP Flujo B).
// One guest per line: `nombre <sep> campo` where the optional field is ONE of:
//   - an email (contains `@`)
//   - a phone (starts with +/digit and is ≥3 chars, non-digit-only)
//   - a cupos integer 1..999 (bare digits — disambiguated from phones)
// The field is OPTIONAL: a name-only line gets cupos=1 (exploration:
// "textarea one name/line, optional | phone/email, server-side parse with
// per-row errors"). A line with an invalid field reports a per-row error and
// parsing continues — never a partial throw.
// Framework-agnostic: imports only zod + the core input schema.

import { GuestInputSchema, type GuestInput } from "./schemas";

export interface GuestParseError {
  /** 1-based line number in the textarea. */
  line: number;
  message: string;
}

export interface GuestParseResult {
  items: GuestInput[];
  errors: GuestParseError[];
}

const NAME_MAX = 120;
const FIELD_INVALID_MESSAGE =
  "Campo inválido: debe ser un email, teléfono o cupos (entero 1-999)";

// Separator priority for ONE line (split at the FIRST separator of the first
// matching type): `;` (primary — same key as comma on es keyboards, standard
// es CSV) > `|` (legacy compat) > tab (spreadsheet pastes) > `,` (ONLY when
// the text after the comma is a pure integer — then it means cupos; a comma
// followed by anything else stays part of the name, protecting
// "Apellido, Nombre"). `, N` with pure digits means cupos intent even when
// out of range: the split happens and the range validation below produces
// the "Cupos inválido" error.
//
// Phone minimum ({2,} after the leading +/digit = 3 chars total) is aligned
// with the schema/DB 3..160 bound; the max is enforced by GuestInputSchema.
const PHONE_REGEX = /^[+\d][\d\s().-]{2,}$/;

// Bare digits are cupos (1..999), never a phone — `123` means 123 seats.
const CUPOS_REGEX = /^\d+$/;
const CUPOS_MIN = 1;
const CUPOS_MAX = 999;

function isEmailLike(field: string): boolean {
  return field.includes("@");
}

/** Priority separator scan — see the priority comment above. */
function splitLine(trimmed: string): { name: string; field: string } {
  for (const sep of [";", "|", "\t"]) {
    const idx = trimmed.indexOf(sep);
    if (idx !== -1) {
      return { name: trimmed.slice(0, idx).trim(), field: trimmed.slice(idx + 1).trim() };
    }
  }
  const commaIdx = trimmed.indexOf(",");
  if (commaIdx !== -1) {
    const after = trimmed.slice(commaIdx + 1).trim();
    if (CUPOS_REGEX.test(after)) {
      return { name: trimmed.slice(0, commaIdx).trim(), field: after };
    }
  }
  return { name: trimmed, field: "" };
}

export function parseGuestLines(textarea: string): GuestParseResult {
  const items: GuestInput[] = [];
  const errors: GuestParseError[] = [];

  textarea.split(/\r?\n/).forEach((rawLine, index) => {
    const line = index + 1;
    const trimmed = rawLine.trim();
    if (!trimmed) return; // blank lines are skipped silently

    const { name, field } = splitLine(trimmed);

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

    const candidate: GuestInput = { name, cupos: 1 };
    if (field) {
      if (isEmailLike(field)) {
        // Email FORMAT is validated by GuestInputSchema below (z.email),
        // so schema and bulk-parse agree on what a valid email is.
        candidate.email = field;
      } else if (CUPOS_REGEX.test(field)) {
        const cupos = Number(field);
        if (!Number.isSafeInteger(cupos) || cupos < CUPOS_MIN || cupos > CUPOS_MAX) {
          errors.push({
            line,
            message: `Cupos inválido: debe ser un entero entre ${CUPOS_MIN} y ${CUPOS_MAX}`,
          });
          return;
        }
        candidate.cupos = cupos;
      } else if (!PHONE_REGEX.test(field)) {
        errors.push({ line, message: FIELD_INVALID_MESSAGE });
        return;
      } else {
        candidate.phone = field;
      }
    }

    // Re-validate through the shared schema so contact length bounds
    // (3..160, DB CHECK) also apply to parsed rows.
    const parsed = GuestInputSchema.safeParse(candidate);
    if (!parsed.success) {
      errors.push({
        line,
        message: parsed.error.issues[0]?.message ?? "Datos inválidos",
      });
      return;
    }
    items.push(parsed.data);
  });

  return { items, errors };
}
