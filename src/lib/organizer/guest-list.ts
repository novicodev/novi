import { GuestInputSchema, type GuestInput } from "@/lib/guest-rsvp/schemas";
import { searchText, STATUS_LABELS, whatsappDigits, type OrganizerGuest } from "./guests";

/** One pasted line: a guest ready to be added, or why it needs a look. */
export type PastedGuest = { line: number; text: string } & (
  | { ok: true; guest: GuestInput & { phone: string | null; treatment: "fam" | null } }
  | { ok: false; reason: string }
);
/** What fits in one request without making the host wait. */
export const PASTE_LIMIT = 300;

const MARKER = /^\s*(?:[-*•–]|\d{1,3}[.)])\s+/;
/** Only what says so is a family: "Los primos" and "Los Ríos" stay as they were written. */
const FAMILY = /^(?:la\s+)?(?:familia|flia\.?)\s+/i;
const HEADER = /^(?:nombres?|invitad[oa]s?|familia)$/i;
const isSeats = (value: string) => /^\d{1,3}$/.test(value);
const isPhone = (value: string) => /^[+\d][\d\s().-]{5,}$/.test(value) && value.replace(/\D/g, "").length >= 7;

/** A Colombian mobile is written without its country code; any other number needs it. */
function phoneOf(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  if (/^3\d{9}$/.test(digits)) return `+57${digits}`;
  if (/^573\d{9}$/.test(digits)) return `+${digits}`;
  const full = whatsappDigits(value);
  return full ? `+${full}` : null;
}

/** "Name, seats, phone" in any order after the name, from a chat, a note or a spreadsheet. */
function segmentsOf(text: string): string[] {
  const split = (separator: RegExp) => text.split(separator).map((part) => part.trim());
  if (/[\t;|]/.test(text)) return split(/[\t;|]/);
  const parts = split(/,/);
  // "Pérez, Laura" is one name: a comma only separates what looks like seats or a phone.
  const extra = parts.findIndex((part, index) => index > 0 && (isSeats(part) || isPhone(part)));
  return extra < 0 ? [text.trim()] : [parts.slice(0, extra).join(", "), ...parts.slice(extra)];
}

export function parseGuestList(text: string, current: Pick<OrganizerGuest, "name">[]): PastedGuest[] {
  const known = new Set(current.map(({ name }) => searchText(name).trim()));
  return text.split(/\r?\n/).flatMap((raw, index): PastedGuest[] => {
    const line = index + 1, clean = raw.replace(MARKER, "").trim();
    if (!clean) return [];
    const [first, ...rest] = segmentsOf(clean), fields = rest.filter(Boolean);
    if (HEADER.test(first) && fields.every((field) => !/\d/.test(field))) return [];
    const issue = (reason: string): PastedGuest[] => [{ line, text: clean, ok: false, reason }];
    // "Familia Pérez (4)" and "Familia Pérez 4" already say their seats.
    const written = fields.some(isSeats) ? null : first.match(/^(.*\D)\s+(?:x\s?)?(\d{1,2})$/i) ?? first.match(/^(.+?)\s*\((\d{1,3})\)$/);
    const name = (written ? written[1] : first).replace(/\s+/g, " ").trim();
    let seats = written ? Number(written[2]) : 1, phone: string | null = null;
    for (const field of fields) {
      if (isSeats(field)) seats = Number(field);
      else if (isPhone(field)) {
        phone = phoneOf(field);
        if (!phone) return issue("Revisa el teléfono. Si no es de Colombia, escríbelo con + y su indicativo.");
      } else return issue(`No reconocemos «${field}». Después del nombre van los cupos y el teléfono.`);
    }
    if (!name) return issue("Falta el nombre.");
    const parsed = GuestInputSchema.safeParse({ name, cupos: seats, phone, treatment: FAMILY.test(name) ? "fam" : null });
    if (!parsed.success) return issue(parsed.error.issues[0]?.path[0] === "cupos" ? "Los cupos van de 1 a 999." : parsed.error.issues[0]?.message ?? "Revisa esta línea.");
    const key = searchText(name).trim();
    if (known.has(key)) return issue("Ya está en tu lista.");
    known.add(key);
    return [{ line, text: clean, ok: true, guest: { ...parsed.data, phone, treatment: FAMILY.test(name) ? "fam" : null } }];
  });
}

/** "57 300 123 4567": with spaces a spreadsheet keeps it as it is, instead of turning it into a large number. */
const spaced = (phone: string | null) => (phone ?? "").replace(/\D/g, "").replace(/(\d{3})(\d{3})(\d{4})$/, " $1 $2 $3").trim();

/** Opens as columns in Excel in Spanish. A cell never starts as a formula. */
export function guestListCsv(guests: OrganizerGuest[]): string {
  const cell = (value: string) => `"${(/^[=+\-@\t]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
  const rows = guests.map(({ name, cupos, status, phone }) => [cell(name), String(cupos), cell(STATUS_LABELS[status]), cell(spaced(phone))]);
  return `\uFEFF${[["Nombre", "Cupos", "Respuesta", "Teléfono"], ...rows].map((row) => row.join(";")).join("\r\n")}\r\n`;
}
