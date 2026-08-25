// Bulk-parse of the admin mint textarea (MVP Flujo B).
// One guest per line: `nombre | tel/email` where the contact is OPTIONAL
// (exploration: "textarea one name/line, optional | phone/email, server-side
// parse with per-row errors"). A line with an invalid contact reports a
// per-row error and parsing continues — never a partial throw.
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
const CONTACT_INVALID_MESSAGE = "Contacto inválido: debe ser un email o teléfono válido";

// Separator is the FIRST `|`: `nombre | tel/email`. A name containing a `|`
// is split at that first pipe — the part before it becomes the name, the
// rest is treated as the contact.
//
// Phone minimum ({2,} after the leading +/digit = 3 chars total) is aligned
// with the schema/DB 3..160 bound; the max is enforced by GuestInputSchema.
const PHONE_REGEX = /^[+\d][\d\s().-]{2,}$/;

function isEmailLike(contact: string): boolean {
  return contact.includes("@");
}

export function parseGuestLines(textarea: string): GuestParseResult {
  const items: GuestInput[] = [];
  const errors: GuestParseError[] = [];

  textarea.split(/\r?\n/).forEach((rawLine, index) => {
    const line = index + 1;
    const trimmed = rawLine.trim();
    if (!trimmed) return; // blank lines are skipped silently

    const separator = trimmed.indexOf("|");
    const name = (separator === -1 ? trimmed : trimmed.slice(0, separator)).trim();
    const contact = (separator === -1 ? "" : trimmed.slice(separator + 1)).trim();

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

    const candidate: GuestInput = { name };
    if (contact) {
      if (isEmailLike(contact)) {
        // Email FORMAT is validated by GuestInputSchema below (z.email),
        // so schema and bulk-parse agree on what a valid email is.
        candidate.email = contact;
      } else if (!PHONE_REGEX.test(contact)) {
        errors.push({ line, message: CONTACT_INVALID_MESSAGE });
        return;
      } else {
        candidate.phone = contact;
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
