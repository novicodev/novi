import { capitalize, dayMonth, type Facts, type SceneId } from "@/invitations/kit/scenes/facts";
import type { ReplyCopy } from "@/invitations/kit/scenes/WhatsAppReply";

export { SCENES as order } from "@/invitations/kit/scenes/facts";

export const reply: ReplyCopy = {
  ask: "Escribe tu nombre y confirma", missing: "Primero escribe tu nombre", yes: "Sí, ahí estaré", no: "No podré ir",
  coming: "¡Te espero! Envía el mensaje en WhatsApp", declined: "Gracias por avisarme. Envía el mensaje en WhatsApp",
};

/** Texts the scene draws on paper. The page keeps them for reading aloud, and shows them when no scene runs. */
export const DRAWN: Partial<Record<SceneId, readonly string[]>> = { cover: ["kicker"], countdown: ["left"], date: ["title", "moments"], colors: ["names"] };
/** On the letter, before it folds into an envelope. */
export const LETTER = ["Tu compañía", "es el mejor", "regalo"];

const DRESS = { formal: ["Vestuario formal", "Vestido largo y traje"], semi_formal: ["Vestuario semiformal", "Elegante y flexible"], smart_casual: ["Casual elegante", "Arreglado y cómodo"], unspecified: ["Ven como quieras", "No hay código de vestuario"] };
const GIFTS = { cash_envelopes: "Lluvia de sobres", transfer: "Regalo por transferencia", external_registry: "Mesa de regalos", novi_registry: "Mesa de regalos", other: "Regalos" };
const at = (hour: string) => `${hour.startsWith("1:") ? "a la" : "a las"} ${hour}`;

/**
 * Every sentence, by section and by the key (`data-t`) that ties it to its
 * element. `title` becomes the heading and `link` the map button. Never state a
 * fact that is not in `facts`.
 */
export function sceneCopy(facts: Facts): Record<SceneId, Record<string, string>> {
  const { ceremony, reception, transport, dress, colors, gifts } = facts;
  const when = (moment: { date: string; hour: string }) => [moment.date === facts.date ? "" : capitalize(dayMonth(moment.date)), moment.hour].filter(Boolean).join(", ");
  return {
    cover: { kicker: "Mis XV años", date: `${facts.weekday} ${facts.day} de ${facts.month} de ${facts.year}`, guest: facts.guest && `Para ${facts.guest}`, hint: "Desliza para ver más" },
    message: { text: facts.message, hosts: facts.hosts && (/invita/i.test(facts.hosts) ? facts.hosts : `${facts.message ? "Invitan" : "Te invitan"} ${facts.hosts}`) },
    countdown: { title: "Faltan" },
    date: { title: `${facts.weekday} ${facts.day} de ${facts.month}`, moments: facts.moments.map(({ label, hour }) => `${label}: ${hour}`).join("\n") },
    ceremony: ceremony ? { title: "La ceremonia", when: when(ceremony), place: ceremony.name, address: ceremony.address, link: ceremony.map && "Cómo llegar" } : {},
    reception: { title: reception.name, when: `La fiesta, ${when(reception)}`, address: reception.address, link: reception.map && "Cómo llegar" },
    transport: transport ? { title: "Vamos en bus", when: `Sale ${transport.date === facts.date ? "" : `el ${dayMonth(transport.date)} `}${at(transport.hour)}`, place: transport.name, address: transport.address, text: transport.instructions, link: "Punto de encuentro" } : {},
    gallery: { title: "Colgué mis fotos\nen el jardín", text: facts.gallery.length > 1 ? "Toca una para verla completa" : "Tócala para verla completa" },
    dress: dress ? { title: DRESS[dress.code][0], text: dress.note || DRESS[dress.code][1] } : {},
    colors: colors ? { title: "Colores reservados", names: colors.known.map(({ name }) => capitalize(name)).join(", "), written: colors.written, text: "Por favor, elige otros para tu ropa." } : {},
    gifts: gifts ? { title: GIFTS[gifts.mode as keyof typeof GIFTS], text: gifts.details || "Que vengas ya es el regalo." } : {},
    note: { title: "Para tener en cuenta", text: facts.note },
    rsvp: { title: facts.rsvp ? "¿Vienes?" : "Te espero", deadline: facts.deadline && `Respóndeme antes del ${dayMonth(facts.deadline)}`, footer: facts.footer },
  };
}
