/** Fictitious sources for visual review; never a production selection source. */
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import type { CuentoDeHadasData } from "./Invitation";
import type { StoryArtwork } from "./artwork";
import type { CompileCuentoDeHadasInput } from "./compile";
import { castleArtwork, cuentoDeHadasManifest } from "./manifest";

const map = { provider: "google-maps", href: "https://maps.google.com/?q=Medellin" } as const;

export const cuentoFixture: CuentoDeHadasData = {
  publicFacts: { event: { slug: "cuento-sintetico", name: "Los XV de Isabella", type: "xv", startsAt: "2027-10-16T19:00:00-05:00", timeZone: "America/Bogota", venue: { name: "Jardín de Cristal", address: "Avenida de muestra 12, Medellín" } } },
  content: {
    hero: { title: "Los XV de Isabella", protagonist: "Isabella", hosts: "La familia Rivera te invita a celebrar los XV años de" },
    narrative: { opening: { paragraphs: ["Quiero compartir contigo la noche en que mi cuento comienza. Tu presencia hará que este recuerdo brille para siempre."], attribution: "Isabella" } },
    moments: [{ kind: "reception", date: "2027-10-16", time: "19:00", venue: { name: "Jardín de Cristal", address: "Avenida de muestra 12, Medellín", map } }],
    details: { dressCode: { code: "formal", notes: "Vestido largo y traje oscuro." }, reservedColors: { tokens: ["blue"] }, gifts: { mode: "cash_envelopes", details: "Tu presencia es el mejor regalo." } },
    footer: { hashtag: "#LosXVdeIsabella" },
  },
  capabilities: {
    countdown: { payload: { target: "event-start" } },
    whatsappRsvp: { payload: { phone: "+57 300 000 0000", message: "Confirmo mi asistencia a los XV de Isabella.", deadline: "2027-10-01" } },
  } as unknown as CuentoDeHadasData["capabilities"],
  assets: [],
  guest: null,
  design: { heroFocalPoint: "center" },
};

/** Long name, ceremony, transport, every detail and an irregular hour. */
export const cuentoAbundantFixture: CuentoDeHadasData = {
  ...cuentoFixture,
  publicFacts: { event: { ...cuentoFixture.publicFacts.event, startsAt: "2027-10-16T16:20:00-05:00" } },
  content: {
    ...cuentoFixture.content,
    hero: { ...cuentoFixture.content.hero, protagonist: "María Alejandra de los Ángeles" },
    moments: [{ kind: "ceremony", date: "2027-10-16", time: "16:20", venue: { name: "Parroquia de la Colina", address: "Calle de muestra 8, Medellín", map } }, ...cuentoFixture.content.moments],
    details: { ...cuentoFixture.content.details, reservedColors: { tokens: ["white", "gold", "blue"], other: "Tampoco lila" }, note: "El salón cuenta con parqueadero para invitados." },
    transport: { meetingPoint: { name: "Plaza de las Acacias", address: "Calle de muestra 5, Medellín", mapsUrl: map.href }, departureAt: "2027-10-16T17:45:00-05:00", instructions: "Llega diez minutos antes de la salida." },
  },
};

/** The provisional client art shares the measured coordinates of the pending one. */
export const provisionalArtwork = (src: string): StoryArtwork => ({ ...castleArtwork, src });

/** The same synthetic onboarding answers as any XV template, confirmed for this design. */
export function cuentoDeHadasFixtureInput(reduced = false): CompileCuentoDeHadasInput {
  const { release, variant, defaults } = cuentoDeHadasManifest;
  return { ...xvRomanticoFixtureInput(reduced), settings: { revision: 1, release, variant, ...defaults } };
}
