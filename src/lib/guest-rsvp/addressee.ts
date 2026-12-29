import type { GuestTreatment } from "./types";

type Addressee = { name: string; treatment: string | null };

const GREETINGS: Partial<Record<GuestTreatment, string>> = { a: "Querida", d: "Querido" };
/** "Familia Pérez", "Flia. Pérez" and "Los Pérez" are the same family, and it is named only once. */
const FAMILY = /^(?:la\s+)?(?:familia|flia\.?|fam\.?)\s+/i, PLURAL = /^[Ll]os\s+(?=\p{Lu})/u;

/**
 * How an invitation names who receives it: a person, a couple, a family or a
 * group. "Querida" and "Querido" are only said when the host chose them. The
 * line never guesses whether a name is of a woman or of a man, and a group can
 * be two sisters, so it says "Para Laura y Sofía".
 */
export function guestAddressee({ name, treatment }: Addressee): string {
  const clean = name.trim().replace(/\s+/g, " ");
  if (!clean) return "";
  const surname = clean.replace(FAMILY, "").replace(PLURAL, "");
  // "Los primos" are not the family Primos, even when the host marked them as a family.
  if (treatment === "fam" && !/^l[oa]s\s/i.test(surname)) return `Querida familia ${surname}`;
  const greeting = treatment && Object.hasOwn(GREETINGS, treatment) && GREETINGS[treatment as GuestTreatment];
  if (greeting) return `${greeting} ${clean}`;
  return FAMILY.test(clean) ? `Para la familia ${clean.replace(FAMILY, "")}` : `Para ${clean.replace(/^L(?=[oa]s?\s)/, "l")}`;
}
