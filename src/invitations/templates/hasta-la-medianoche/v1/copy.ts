import { capitalize, dayMonth, type Facts, type SceneId } from "@/invitations/kit/scenes/facts";
import type { ReplyCopy } from "@/invitations/kit/scenes/WhatsAppReply";

/** The order of the sections. Change it if the design tells the story another way; every one must be here. */
export const order: readonly SceneId[] = ["cover", "message", "date", "countdown", "transport", "ceremony", "reception", "gallery", "dress", "colors", "gifts", "note", "rsvp"];

export const reply: ReplyCopy = {
  ask: "Escribe tu nombre", missing: "Primero escribe tu nombre", yes: "Sí, ahí estaré", no: "No podré ir",
  coming: "¡Te espero! Envía el mensaje en WhatsApp", declined: "Gracias por avisarme. Envía el mensaje en WhatsApp",
};

const DRESS = { formal: "Vestido largo y traje", semi_formal: "Elegante y flexible", smart_casual: "Arreglado y cómodo", unspecified: "Ven como te sientas bien" };
const DRESS_TITLE = { formal: "Vestuario formal", semi_formal: "Vestuario semiformal", smart_casual: "Casual elegante", unspecified: "Sin código de vestuario" };
const GIFTS = { cash_envelopes: "Lluvia de sobres", transfer: "Regalo por transferencia", external_registry: "Mesa de regalos", novi_registry: "Mesa de regalos", other: "Regalos" };

/**
 * Every sentence, by section and by the key (`data-t`) that ties it to its
 * element. `title` becomes the heading and `link` the map button. Rewrite the
 * wording in the voice of the design; never state a fact that is not in `facts`.
 */
export function sceneCopy(facts: Facts): Record<SceneId, Record<string, string>> {
  const { ceremony, reception, transport, dress, colors, gifts } = facts;
  const when = (moment: { date: string; hour: string }) => `${moment.date === facts.date ? "" : `${capitalize(dayMonth(moment.date))}, `}${moment.hour}`;
  const departure = (moment: { date: string; hour: string }) => moment.date === facts.date ? `Sale a la${/^0?1:/.test(moment.hour) ? "" : "s"} ${moment.hour}` : `Sale el ${dayMonth(moment.date)}, ${moment.hour}`;
  return {
    cover: { kicker: "Mis XV años", date: `${facts.weekday} ${facts.day} de ${facts.month} de ${facts.year}`, guest: facts.guest && `Para ${facts.guest}`, first: "Había una vez una calabaza", second: "que se volvió carroza", third: "y un vestido que quería bailar" },
    message: { text: facts.message, hosts: facts.hosts && (/invita/i.test(facts.hosts) ? facts.hosts : `Invitan: ${facts.hosts}`) },
    countdown: { title: "Falta poco" },
    date: { title: `${facts.weekday} ${facts.day} de ${facts.month}`, moments: facts.moments.map(({ label, hour }) => `${hour}   ${label}`).join("\n") },
    ceremony: ceremony ? { title: "La ceremonia", when: when(ceremony), place: ceremony.name, address: ceremony.address, link: ceremony.map && "Cómo llegar" } : {},
    reception: { title: "La fiesta", when: when(reception), place: reception.name, address: reception.address, link: reception.map && "Cómo llegar" },
    transport: transport ? { title: "Vamos en bus", when: departure(transport), place: transport.name, address: transport.address, text: transport.instructions, link: "Punto de encuentro" } : {},
    gallery: { title: "Mis fotos", text: facts.gallery.length > 1 ? "Elige una para verla completa" : "Elígela para verla completa" },
    dress: dress ? { title: DRESS_TITLE[dress.code], text: dress.note || DRESS[dress.code] } : {},
    colors: colors ? { title: "Colores reservados", text: [...colors.known.map(({ name }) => capitalize(name)), colors.written].filter(Boolean).join(", ") } : {},
    gifts: gifts ? { title: GIFTS[gifts.mode as keyof typeof GIFTS], text: gifts.details || "Que vengas ya es el regalo." } : {},
    note: { title: "Para tener en cuenta", text: facts.note },
    rsvp: { title: facts.rsvp ? "¿Me acompañas?" : "Te espero", deadline: facts.deadline && `Respóndeme antes del ${dayMonth(facts.deadline)}`, footer: facts.footer },
  };
}
