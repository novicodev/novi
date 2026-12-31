/** Fictitious sources for visual review; never a production selection source. */
import { sampleMedia } from "@/invitations/kit/scenes/samples";
import { noviSignature } from "@/invitations/kit/signature/signature";
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import type { CompileHiloAzulInput } from "./compile";
import type { HiloAzulData } from "./facts";
import { hiloAzulManifest } from "./manifest";

const map = { provider: "google-maps", href: "https://maps.google.com/?q=Medellin" } as const;
const capabilities = (deadline?: string) => ({
  countdown: { payload: { target: "event-start" }, fallback: "omit" },
  whatsappRsvp: { payload: { phone: "573000000000", message: "Confirmo mi asistencia a los XV de Renata.", ...(deadline ? { deadline } : {}) }, fallback: "omit" },
  noviSignature,
}) as HiloAzulData["capabilities"];

export const hiloFixture: HiloAzulData = {
  publicFacts: { event: { slug: "hilo-sintetico", name: "Los XV de Renata", type: "xv", startsAt: "2027-11-20T16:30:00-05:00", timeZone: "America/Bogota", venue: { name: "Capilla del Prado", address: "Calle de muestra 9, Medellín" } } },
  content: {
    hero: { title: "Los XV de Renata", protagonist: "Renata", hosts: "Lucía y Andrés Rivera" },
    narrative: { opening: { paragraphs: ["Mi mamá dice que las cosas bonitas se hacen puntada a puntada. Llevo quince años en esta y quiero que la veas."], attribution: "Renata" } },
    moments: [
      { kind: "ceremony", date: "2027-11-20", time: "16:30", venue: { name: "Capilla del Prado", address: "Calle de muestra 9, Medellín", map } },
      { kind: "reception", date: "2027-11-20", time: "19:00", venue: { name: "Casa Alhelí", address: "Carrera de muestra 18, Medellín", map } },
    ],
    details: { dressCode: { code: "formal" }, reservedColors: { tokens: ["white", "gold"] }, gifts: { mode: "cash_envelopes", details: "Que vengas ya es el regalo. Si quieres darme algo más, habrá un buzón para sobres." } },
  },
  capabilities: capabilities("2027-11-01"),
  assets: [{ role: "hero", path: "", src: "/invitation-releases/hilo-azul/v1/retrato-muestra.webp", alt: "Quinceañera ficticia de espaldas en un jardín de noche" }],
  guest: null,
  design: { heroFocalPoint: "center" },
};

/** Long name, transport, photos, a song, every detail and a box of gifts. */
export const hiloAbundantFixture: HiloAzulData = {
  ...hiloFixture,
  content: {
    ...hiloFixture.content,
    hero: { ...hiloFixture.content.hero, protagonist: "María Alejandra de los Ángeles" },
    details: {
      dressCode: { code: "smart_casual", notes: "Zapatos cómodos, que la pista es de pasto." }, reservedColors: { tokens: ["white", "gold", "pink", "red"], other: "lila y verde" },
      gifts: { mode: "other", details: "Si quieres traerme algo, me encantan los libros y las cosas hechas a mano." }, note: "El salón tiene parqueadero para invitados. Es una celebración para mayores de doce años, y cada tarjeta es válida para dos personas.",
    },
    transport: { meetingPoint: { name: "Parque de las Acacias", address: "Calle de muestra 5, Medellín", mapsUrl: map.href }, departureAt: "2027-11-20T15:30:00-05:00", instructions: "Llega diez minutos antes. El bus regresa a la 1:00 a. m." },
    footer: { hashtag: "#LosXVdeMaría" },
  },
  capabilities: { ...hiloFixture.capabilities, music: sampleMedia.music },
  assets: [...hiloFixture.assets, ...[...sampleMedia.photos, sampleMedia.audio].map((asset) => ({ ...asset, path: "" }))],
  guest: { name: "Tía Mónica" },
};

/** Only what every order must have, without a photograph. */
export const hiloReducedFixture: HiloAzulData = {
  ...hiloFixture,
  publicFacts: { event: { ...hiloFixture.publicFacts.event, startsAt: "2027-11-20T19:00:00-05:00" } },
  content: {
    hero: { title: "Los XV de Luz", protagonist: "Luz" }, narrative: {}, details: {},
    moments: [{ kind: "reception", date: "2027-11-20", time: "19:00", venue: { name: "Casa Alhelí", address: "Carrera de muestra 18, Medellín" } }],
  },
  capabilities: capabilities(),
  assets: [],
};

/** The same synthetic onboarding answers as any XV template, confirmed for this design. */
export function hiloAzulFixtureInput(reduced = false): CompileHiloAzulInput {
  const { release, variant, defaults } = hiloAzulManifest;
  return { ...xvRomanticoFixtureInput(reduced), settings: { revision: 1, release, variant, ...defaults } };
}
