// Pure line parser for the `guest-admin` Edge Function (external Astro
// organizer API). SELF-CONTAINED copy of src/lib/guest-rsvp/bulk-parse.ts
// adapted to cupos — Deno-free (no zod, no Deno globals) so it can be unit
// tested with vitest and imported by the Deno entry without app imports.
//
// One guest per line: `nombre | campo` where the field after the FIRST `|`
// is ONE of:
//   - an email (contains `@`, light format check)
//   - a phone (starts with +/digit and is >=3 chars, non-digit-only)
//   - a cupos integer 1..999 (bare digits — disambiguated from phones)
// The field is OPTIONAL: a name-only line gets cupos=1. Invalid lines report
// a per-row error and parsing continues — never a partial throw.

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
}

export interface GuestParseResult {
  items: GuestItem[];
  errors: GuestParseError[];
}

const NAME_MAX = 120;
const FIELD_INVALID_MESSAGE =
  "Campo inválido: debe ser un email, teléfono o cupos (entero 1-999)";

// Phone minimum ({2,} after the leading +/digit = 3 chars total) aligns with
// the guests table CHECK (3..160). Bare digits are cupos, never a phone.
const PHONE_REGEX = /^[+\d][\d\s().-]{2,}$/;
const CUPOS_REGEX = /^\d+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CUPOS_MIN = 1;
const CUPOS_MAX = 999;

export function parseGuestLinesWithCupos(textarea: string): GuestParseResult {
  const items: GuestItem[] = [];
  const errors: GuestParseError[] = [];

  textarea.split(/\r?\n/).forEach((rawLine, index) => {
    const line = index + 1;
    const trimmed = rawLine.trim();
    if (!trimmed) return; // blank lines are skipped silently

    const separator = trimmed.indexOf("|");
    const name = (separator === -1 ? trimmed : trimmed.slice(0, separator)).trim();
    const field = (separator === -1 ? "" : trimmed.slice(separator + 1)).trim();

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
      if (field.includes("@")) {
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

    items.push(item);
  });

  return { items, errors };
}