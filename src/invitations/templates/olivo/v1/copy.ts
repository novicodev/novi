import { capitalize, dayMonth } from "@/invitations/kit/scenes/facts";
import type { ReplyCopy } from "@/invitations/kit/scenes/WhatsAppReply";
import type { WeddingFacts, WeddingSceneId } from "@/invitations/kit/scenes/wedding";

export { WEDDING_SCENES as order } from "@/invitations/kit/scenes/wedding";

/** The answer only counts when the message is sent, so both endings say it. */
export const reply: ReplyCopy = {
  ask: "Escribe tu nombre", missing: "Primero escribe tu nombre", yes: "Sí, ahí estaré", no: "No podré ir",
  coming: "Falta enviarlo en WhatsApp", declined: "Falta enviarlo en WhatsApp",
};

/** Texts the scene draws. The page keeps them for reading aloud, and shows them when no scene runs. */
export const DRAWN: Partial<Record<WeddingSceneId, readonly string[]>> = { cover: ["name"], date: ["day", "left"] };

const DRESS = { formal: "Formal", semi_formal: "Semiformal", smart_casual: "Casual elegante", unspecified: "Vístete como quieras" };
const CASH = { title: "Lluvia de sobres", text: "Si quieres darnos un regalo, puede ser en un sobre." }, LIST = { title: "Lista de regalos", text: "Si quieres darnos un regalo, esta es nuestra lista." };
const GIFTS = {
  cash_envelopes: CASH, transfer: { title: "Regalos", text: "Si quieres darnos un regalo, puede ser por transferencia." }, external_registry: LIST, novi_registry: LIST,
  other: { title: "Regalos", text: "Si quieres traernos un regalo, lo recibiremos con cariño." },
};

/**
 * Every sentence, by section and by the key (`data-t`) that ties it to its
 * element. `title` becomes the heading and `link` the button that opens another
 * page. Never state a fact that is not in `facts`.
 */
export function sceneCopy(facts: WeddingFacts): Record<WeddingSceneId, Record<string, string>> {
  const { ceremony, reception, dress, colors, gifts } = facts, day = `${facts.day} de ${facts.month}`;
  const when = (moment: { date: string; hour: string }) => (moment.date === facts.date ? moment.hour : `${capitalize(dayMonth(moment.date))}, ${moment.hour}`);
  const venue = (moment: NonNullable<typeof ceremony>) => ({ hour: when(moment), place: moment.name, address: moment.address, link: moment.map && "Cómo llegar" });
  return {
    cover: { kicker: "Nos casamos", when: `${facts.weekday} ${day} de ${facts.year}`, guest: facts.greeting },
    message: { message: facts.message, hosts: facts.hosts && (/invita/i.test(facts.hosts) ? facts.hosts : `${facts.message ? "Invitan" : "Te invitan"}\n${facts.hosts.replaceAll(" y ", "\u00a0y\u00a0")}`) },
    story: { title: "Nuestra historia", story: facts.story },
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
/** What the envelope says once it is closed, after answering by WhatsApp. */
export const endingCopy = (facts: WeddingFacts) => ({ thanks: "Te esperamos", until: `el ${facts.day} de ${facts.month}`, sorry: "Gracias por avisarnos" });
export const ENDING = { send: "Enviar en WhatsApp", again: "Cambiar mi respuesta" };
