import { noviSignature } from "@/invitations/kit/signature/signature";
import type { XvData } from "./facts";

/** Invented people and places. Never put a real client's name, photo or text here. */
const map = { provider: "google-maps" as const, href: "https://maps.google.com/?q=Medellin" };
const rsvp = (deadline?: string): XvData["capabilities"] => ({
  countdown: { payload: { target: "event-start" } },
  noviSignature,
  whatsappRsvp: { payload: { phone: "573000000000", message: "Confirmo mi asistencia a los XV.", ...(deadline ? { deadline } : {}) } },
});
const reception = { kind: "reception" as const, date: "2027-11-20", time: "19:00", venue: { name: "Casa Alhelí", address: "Carrera de muestra 18, Medellín", map } };
const ceremony = { kind: "ceremony" as const, date: "2027-11-20", time: "16:30", venue: { name: "Capilla del Prado", address: "Calle de muestra 9, Medellín", map } };
const long = "Quiero compartir contigo esta noche. ".repeat(13).trim();

/** Synthetic pictures and an original waltz: public/invitation-releases/xv-muestras/v1/ASSETS.md. */
const MEDIA = "/invitation-releases/xv-muestras/v1/";
const photos = ([["retrato", "Quinceañera ficticia con vestido rosa entre flores"], ["lago", "De espaldas junto al lago, con velas encendidas"], ["vestido", "Flores bordadas en la falda del vestido"], ["faroles", "Faroles del jardín de noche"]] as const).map(([name, alt]) => ({ role: "gallery" as const, src: `${MEDIA}${name}.webp`, alt }));
const audio = { role: "audio" as const, src: `${MEDIA}vals-de-papel.mp3`, alt: "" };
export const sampleMedia = { photos, audio, music: { payload: { title: "Vals de papel", artist: "Novi" }, fallback: "omit" as const } };

const normal: XvData = {
  publicFacts: { event: { slug: "muestra-renata", name: "Los XV de Renata", startsAt: "2027-11-20T16:30:00-05:00" } },
  content: {
    hero: { title: "Los XV de Renata", protagonist: "Renata", hosts: "Lucía y Andrés Rivera" },
    narrative: { opening: { paragraphs: ["Quince años caben en una noche si estás tú. Ven a celebrarla conmigo."] } },
    moments: [ceremony, reception],
    details: { dressCode: { code: "formal" }, reservedColors: { tokens: ["white", "gold"] }, gifts: { mode: "cash_envelopes", details: "Que vengas ya es el regalo. Si quieres darme algo más, habrá un buzón para sobres." } },
  },
  capabilities: rsvp("2027-11-01"),
  assets: [], guest: null, design: { heroFocalPoint: "center" },
};
const completo: XvData = {
  ...normal,
  content: {
    ...normal.content,
    hero: { ...normal.content.hero, protagonist: "María Alejandra de los Ángeles" },
    details: {
      dressCode: { code: "smart_casual", notes: "Zapatos cómodos, que la pista es de pasto." }, reservedColors: { tokens: ["white", "gold", "pink", "red"], other: "lila y verde" },
      gifts: { mode: "other", details: "Si quieres traerme algo, me encantan los libros y las cosas hechas a mano." }, note: "El salón tiene parqueadero para invitados, y cada tarjeta es válida para dos personas.",
    },
    transport: { meetingPoint: { name: "Parque de las Acacias", address: "Calle de muestra 5, Medellín", mapsUrl: map.href }, departureAt: "2027-11-20T15:30:00-05:00", instructions: "Llega diez minutos antes. El bus regresa a la 1:00 a. m." },
    footer: { hashtag: "#LosXVdeMaría" },
  },
  capabilities: { ...normal.capabilities, music: sampleMedia.music },
  assets: [...photos, audio],
  guest: { name: "Tía Mónica" },
};
/** Only what every order must have: no photograph, map, ceremony or optional answers. */
const minimo: XvData = {
  ...normal,
  publicFacts: { event: { ...normal.publicFacts.event, startsAt: "2027-11-20T19:00:00-05:00" } },
  content: { hero: { title: "Los XV de Luz", protagonist: "Luz" }, narrative: {}, details: {}, moments: [{ ...reception, venue: { name: reception.venue.name, address: reception.venue.address } }] },
  capabilities: rsvp(), assets: [],
};
/** The longest answers the form accepts. */
const largo: XvData = {
  ...completo,
  content: {
    ...completo.content, narrative: { opening: { paragraphs: [long] } },
    details: { dressCode: { code: "unspecified", notes: long.slice(0, 200) }, reservedColors: { tokens: ["white", "gold", "pink", "black", "red", "blue"], other: "los tonos pastel que se parezcan al vestido" }, gifts: { mode: "cash_envelopes", details: long }, note: long },
    transport: { ...completo.content.transport!, instructions: long },
  },
  capabilities: { ...normal.capabilities, music: { payload: { title: "La canción más larga que alguien quiera escuchar esa noche", artist: "Una orquesta con muchos nombres" } } },
  assets: [...photos, ...photos.map((photo) => ({ ...photo, src: `${photo.src}?otra` })), audio],
};
/** The four cases every design is reviewed with: `?caso=completo`. */
export const samples: Record<string, XvData> = { normal, completo, minimo, largo };
