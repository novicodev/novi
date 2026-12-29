import type { GuestTreatment } from "./types";

type Addressee = { name: string; treatment: string | null };

const GREETINGS: Record<Exclude<GuestTreatment, "fam">, string> = { a: "Querida", d: "Querido", grupo: "Queridos" };
/** "Familia Pérez", "Flia. Pérez" and "Los Pérez" are the same family, and it is named only once. */
const FAMILY = /^(?:la\s+)?(?:familia|flia\.?|fam\.?)\s+/i, PLURAL = /^los\s+/i;

/**
 * How an invitation names who receives it: a person, a couple, a family or a
 * group. The host chooses the treatment; without one the line never guesses
 * whether the name is of a woman or of a man.
 */
export function guestAddressee({ name, treatment }: Addressee): string {
  const clean = name.trim().replace(/\s+/g, " ");
  if (!clean) return "";
  if (treatment === "fam") return `Querida familia ${clean.replace(FAMILY, "").replace(PLURAL, "")}`;
  if (treatment && Object.hasOwn(GREETINGS, treatment)) return `${GREETINGS[treatment as keyof typeof GREETINGS]} ${clean}`;
  return FAMILY.test(clean) ? `Para la familia ${clean.replace(FAMILY, "")}` : `Para ${clean}`;
}
