import { noviSignature } from "@/invitations/kit/signature/signature";
import type { WeddingData } from "./wedding";

/** Invented people and places. Never put a real client's name, photo or text here. */
const map = { provider: "google-maps" as const, href: "https://maps.google.com/?q=Medellin" };
const rsvp = (deadline?: string): WeddingData["capabilities"] => ({
  countdown: { payload: { target: "event-start" } },
  noviSignature,
  whatsappRsvp: { payload: { phone: "573000000000", message: "Quiero confirmar mi asistencia a la boda.", ...(deadline ? { deadline } : {}) } },
});
const ceremony = { kind: "ceremony" as const, date: "2027-11-13", time: "16:30", venue: { name: "Capilla del Prado", address: "Calle de muestra 9, Medellín", map } };
const reception = { kind: "reception" as const, date: "2027-11-13", time: "18:30", venue: { name: "Casa Alhelí", address: "Carrera de muestra 18, Medellín", map } };

/** Still lifes made for Novi: public/invitation-releases/olivo/v1/ASSETS.md. */
const MEDIA = "/invitation-releases/olivo/v1/muestra/";
const still = (name: string, alt: string) => ({ role: "gallery" as const, src: `${MEDIA}${name}.webp`, alt });
const photos = ([["anillos", "Dos argollas junto a una rama de olivo"], ["puesto", "Un puesto de la mesa con una rama de olivo"], ["sobre", "Un sobre verde cerrado con lacre"]] as const).map(([name, alt]) => still(name, alt));
const hero = { role: "hero" as const, src: `${MEDIA}anillos.webp`, alt: "Dos argollas junto a una rama de olivo" };
const audio = { role: "audio" as const, src: "/invitation-releases/xv-muestras/v1/vals-de-papel.mp3", alt: "" };
const music = { payload: { title: "Vals de papel", artist: "Novi" }, fallback: "omit" as const };

const normal: WeddingData = {
  publicFacts: { event: { slug: "muestra-elena-tomas", name: "Boda de Elena y Tomás", startsAt: "2027-11-13T16:30:00-05:00" } },
  content: {
    hero: { title: "Boda de Elena y Tomás", protagonist: "Elena y Tomás", hosts: "Marta y Juan, Rosa y Pedro" },
    narrative: { opening: { paragraphs: ["Queremos celebrarlo con la gente que nos ha visto crecer, y tú eres parte de esa gente."] } },
    moments: [ceremony, reception],
    details: { dressCode: { code: "formal", notes: "Vestido largo y corbata" }, reservedColors: { tokens: ["white", "gold"], other: "oliva" }, gifts: { mode: "cash_envelopes" }, note: "Hay parqueadero en la entrada de la casa." },
    wedding: { ceremony: "religious", children: "adults_only", figures: [{ id: "suitcase", text: "Once mudanzas y la misma maleta" }, { id: "dog", text: "Luna, que llegó antes que los muebles" }, { id: "beach", text: "Palomino, nuestro primer viaje" }], story: "Nos conocimos en una parada de bus, un día que llovió toda la tarde. Tomás tenía paraguas y Elena no. Seis años después seguimos compartiendo el mismo paraguas, y ya casi no sirve." },
  },
  capabilities: rsvp("2027-10-23"),
  assets: [], guest: null, design: { heroFocalPoint: "center" },
};
const completo: WeddingData = {
  ...normal,
  publicFacts: { event: { ...normal.publicFacts.event, name: "Boda de Sara y Daniel" } },
  content: {
    ...normal.content,
    hero: { ...normal.content.hero, title: "Boda de Sara y Daniel", protagonist: "Sara y Daniel" },
    moments: [{ ...ceremony, venue: { ...ceremony.venue, name: "Jardín Las Acacias" } }, reception],
    details: { ...normal.content.details, dressCode: { code: "smart_casual", notes: "Zapato plano, que hay pasto." }, reservedColors: { tokens: ["white"], other: "tonos tierra con flores" }, gifts: { mode: "external_registry" } },
    wedding: { ceremony: "civil", children: "welcome", figures: [{ id: "coffee", text: "El café de las seis, todos los días" }, { id: "bicycle" }, { id: "music", text: "El primer concierto, bajo la lluvia" }], giftRegistryUrl: "https://tienda.example/lista/sara-y-daniel", story: "Nos presentó una amiga que hoy jura que lo tenía todo planeado. No es cierto, pero le damos la razón." },
  },
  capabilities: { ...normal.capabilities, music },
  assets: [hero, ...photos, ...photos.map((photo) => ({ ...photo, src: `${photo.src}?otra` })), ...photos.slice(0, 2).map((photo) => ({ ...photo, src: `${photo.src}?mas` })), audio],
  guest: { name: "Tía Mónica" },
};
/** The public demo: every section of a complete order, with a short name for the cover. */
export const weddingDemo: WeddingData = {
  ...normal,
  capabilities: { ...normal.capabilities, music },
  assets: [hero, photos[1], still("velas", "Tres velas encendidas en candeleros dorados"), photos[2], audio],
};
/** Only what every order must have: no photograph, map, ceremony or optional answers. */
const minimo: WeddingData = {
  ...normal,
  publicFacts: { event: { slug: "muestra-luz-leo", name: "Boda de Luz y Leo", startsAt: "2027-11-13T18:30:00-05:00" } },
  content: { hero: { title: "Boda de Luz y Leo", protagonist: "Luz & Leo" }, narrative: {}, details: {}, moments: [{ ...reception, venue: { name: reception.venue.name, address: reception.venue.address } }] },
  capabilities: rsvp(),
};
const words = (length: number, text = "Queremos que ese día estén las personas que nos han acompañado desde el principio. ") => text.repeat(Math.ceil(length / text.length)).slice(0, length).trim();
/** The longest answers the form accepts. */
const largo: WeddingData = {
  ...completo,
  content: {
    hero: { title: "Boda de María Fernanda y Juan Sebastián", protagonist: "María Fernanda de los Ángeles y Juan Sebastián del Río", hosts: words(200, "María Cristina Restrepo y Juan Guillermo Betancur, Luz Marina Echavarría y Pedro Antonio Londoño, ") },
    narrative: { opening: { paragraphs: [words(1200)] } },
    moments: [ceremony, reception].map((moment) => ({ ...moment, venue: { ...moment.venue, name: words(120, "Hacienda Los Almendros de la Montaña, salón de los espejos, "), address: words(200, "Kilómetro 14 de la vía de muestra, vereda El Mirador, entrada por el portón verde, ") } })),
    details: { dressCode: { code: "smart_casual", notes: words(200) }, reservedColors: { tokens: ["white", "gold", "pink", "black", "red", "blue"], other: "vinotinto, verde, lila y terracota" }, gifts: { mode: "cash_envelopes", details: words(500) }, note: words(500) },
    wedding: { ceremony: "religious", children: "adults_only", figures: (["football", "cooking", "camera"] as const).map((id) => ({ id, text: words(46, "El sancocho de los domingos en casa de la abuela, ") })), story: words(500) },
  },
  capabilities: { ...normal.capabilities, music: { payload: { title: "La canción más larga que alguien quiera escuchar esa noche", artist: "Una orquesta con muchos nombres" } } },
};
/** The four cases every wedding design is reviewed with: `?caso=completo`. */
export const weddingSamples: Record<string, WeddingData> = { normal, completo, minimo, largo };
