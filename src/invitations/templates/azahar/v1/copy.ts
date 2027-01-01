import { capitalize, dayMonth } from "@/invitations/kit/scenes/facts";
import type { ReplyCopy } from "@/invitations/kit/scenes/WhatsAppReply";
import { weddingOrder, type WeddingFacts, type WeddingSceneId } from "@/invitations/kit/scenes/wedding";
import { STORY_FIGURES } from "@/lib/onboarding/storyFigures";

/** The sections of a wedding, and one more with the figures of their story. */
export type SectionId = WeddingSceneId | "figures";
const ORDER = ["cover", "message", "story", "gallery", "date", "ceremony", "reception", "dress", "gifts", "note", "rsvp"] as const;
/** From the morning of the cover to the night of the answer. What was not answered is not in the list. */
export function sectionsOf(facts: WeddingFacts): SectionId[] {
  const ids = weddingOrder(facts, ORDER);
  // The figures come after everything the couple tells in words.
  const at = Math.max(...(["cover", "message", "story"] as const).map((id) => ids.indexOf(id))) + 1;
  return facts.figures.length ? [...ids.slice(0, at), "figures", ...ids.slice(at)] : ids;
}

/** The answer only counts when the message is sent, so both endings say it. */
export const reply: ReplyCopy = {
  ask: "Escribe tu nombre", missing: "Primero escribe tu nombre", yes: "Sí, ahí estaré", no: "No podré ir",
  coming: "Falta enviarlo en WhatsApp", declined: "Falta enviarlo en WhatsApp",
};

/** Texts the wall has carved. The page keeps them for reading aloud, and shows them when no scene runs. */
export const DRAWN: Partial<Record<SectionId, readonly string[]>> = { cover: ["name"], date: ["day"], ceremony: ["hour"], reception: ["hour"] };

const DRESS = { formal: "Formal", semi_formal: "Semiformal", smart_casual: "Casual elegante", unspecified: "Vístete como quieras" };
const CASH = { title: "Lluvia de sobres", text: "Si quieres darnos un regalo, puede ser en un sobre." }, LIST = { title: "Lista de regalos", text: "Si quieres darnos un regalo, esta es nuestra lista." };
const GIFTS = {
  cash_envelopes: CASH, transfer: { title: "Regalos", text: "Si quieres darnos un regalo, puede ser por transferencia." }, external_registry: LIST, novi_registry: LIST,
  other: { title: "Regalos", text: "Si quieres traernos un regalo, lo recibiremos con cariño." },
};

/** "4:30" goes carved, and what is left of the hour under it: "p. m." or, on another day, "p. m. del 12 de noviembre". */
export function carvedHour(facts: WeddingFacts, moment: { date: string; hour: string }) {
  const [, digits = moment.hour, half = ""] = moment.hour.match(/^(\d{1,2}:\d{2})\s*(.*)$/) ?? [];
  return { digits, half: moment.date === facts.date ? half : `${half} del ${dayMonth(moment.date)}`.trim() };
}

/**
 * Every sentence, by section and by the key (`data-t`) that ties it to its
 * element. `title` becomes the heading and `link` the button that opens another
 * page. Never state a fact that is not in `facts`.
 */
export function sceneCopy(facts: WeddingFacts): Record<SectionId, Record<string, string>> {
  const { ceremony, reception, dress, colors, gifts } = facts, day = `${facts.day} de ${facts.month}`;
  const when = (moment: { date: string; hour: string }) => (moment.date === facts.date ? moment.hour : `${capitalize(dayMonth(moment.date))}, ${moment.hour}`);
  const venue = (moment: NonNullable<typeof ceremony>) => ({ hour: when(moment), place: moment.name, address: moment.address, link: moment.map && "Cómo llegar" });
  return {
    cover: { kicker: "Nos casamos", when: `${facts.weekday} ${day} de ${facts.year}`, guest: facts.greeting },
    message: { message: facts.message, hosts: facts.hosts && (/invita/i.test(facts.hosts) ? facts.hosts : `${facts.message ? "Invitan" : "Te invitan"}\n${facts.hosts.replaceAll(" y ", "\u00a0y\u00a0")}`) },
    story: { title: "Nuestra historia", story: facts.story },
    figures: { title: facts.story ? "" : "Nuestra historia", ...Object.fromEntries(facts.figures.map(({ text }, i) => [`figure${i}`, text])) },
    date: { weekday: facts.weekday, day: String(facts.day), month: `${facts.month} de ${facts.year}` },
    ceremony: ceremony ? { title: facts.ceremonyType === "civil" ? "Ceremonia civil" : "Ceremonia", ...venue(ceremony) } : {},
    reception: { title: "Recepción", ...venue(reception) },
    gallery: { title: "Nosotros" },
    dress: {
      title: dress ? "Vestuario" : "", code: dress ? DRESS[dress.code] : "", note: dress?.note ?? "",
      colors: colors ? "Estos colores están reservados" : "", written: colors?.written ?? "",
      ...Object.fromEntries((colors?.known ?? []).map(({ name }, i) => [`color${i}`, capitalize(name)])),
    },
    gifts: gifts ? { title: GIFTS[gifts.mode as keyof typeof GIFTS].title, details: gifts.details || GIFTS[gifts.mode as keyof typeof GIFTS].text, link: facts.giftList && "Ver la lista" } : {},
    note: { title: "Para tener en cuenta", children: facts.children === "welcome" ? "Los niños también están invitados." : facts.children === "adults_only" ? "Esta vez celebramos sin niños. Gracias por entenderlo." : "", note: facts.note },
    rsvp: { title: facts.rsvp ? "¿Nos acompañas?" : "Te esperamos", see: facts.rsvp ? "" : `el ${day}`, deadline: facts.deadline && `Confírmanos antes del ${dayMonth(facts.deadline)}` },
  };
}
/** What only the wall needs: what goes beside something carved. It is never read aloud, because the page already says it whole. */
export const stagedCopy = (facts: WeddingFacts): Partial<Record<SectionId, Record<string, string>>> =>
  ({ ceremony: facts.ceremony ? { half: carvedHour(facts, facts.ceremony).half } : {}, reception: { half: carvedHour(facts, facts.reception).half } });
/** A figure without a phrase is only seen, so its name is kept for reading aloud. */
export const figureLabel = (id: WeddingFacts["figures"][number]["id"]) => STORY_FIGURES.find((figure) => figure.id === id)!.label;
/** What the wall says under the flowers and over them, after answering. */
export const endingCopy = (facts: WeddingFacts) => ({ thanks: "Te esperamos", until: `el ${facts.day} de ${facts.month}`, sorry: "Gracias por avisarnos" });
export const ENDING = { send: "Enviar en WhatsApp", again: "Cambiar mi respuesta" };
