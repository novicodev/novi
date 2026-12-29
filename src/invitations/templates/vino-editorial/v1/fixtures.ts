/** Fictitious sources for visual review; never a production selection source. */
import { noviSignature } from "@/invitations/kit/signature/signature";
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import type { VinoEditorialData } from "./Invitation";
import type { CompileVinoEditorialInput } from "./compile";
import { vinoEditorialManifest } from "./manifest";

const map = { provider: "google-maps", href: "https://maps.google.com/?q=Medellin" } as const;

export function vinoEditorialFixtureInput(reduced = false): CompileVinoEditorialInput {
  const { release, variant, defaults } = vinoEditorialManifest;
  return { ...xvRomanticoFixtureInput(reduced), settings: { revision: 1, release, variant, ...defaults } };
}

const venue = { name: "Jardines del Alba", address: "Medellín" };
const title = "Mis XV · Alma";
export const minimal: VinoEditorialData = {
  publicFacts: { event: { slug: "alma-xv", name: title, type: "xv", startsAt: "2027-10-16T19:00:00-05:00", timeZone: "America/Bogota", venue } },
  content: {
    hero: { title, protagonist: "Alma" }, narrative: {}, details: {},
    moments: [{ kind: "reception", date: "2027-10-16", time: "19:00", venue }],
  },
  assets: [], guest: null, capabilities: {}, design: { heroFocalPoint: "center" },
};

export const demo: VinoEditorialData = {
  ...minimal,
  content: {
    ...minimal.content,
    hero: { ...minimal.content.hero, hosts: "Familia Rivera" },
    narrative: { opening: { paragraphs: [
      "Hay celebraciones que se recuerdan por la forma en que nos hacen sentir.",
      "Una nueva etapa, rodeada del cariño de la familia y de los momentos que se vuelven recuerdos.",
      "Hoy comienza una página especial para Alma.",
    ] } },
    details: { dressCode: { code: "formal" }, reservedColors: { tokens: ["pink"], other: "crema" },
      gifts: { mode: "cash_envelopes", details: "Los pequeños detalles acompañan los recuerdos que duran para siempre." } },
    footer: { message: "Alma ✦ Mis XV · 2027" },
  },
  capabilities: { countdown: { fallback: "omit", payload: { target: "event-start" } },
    whatsappRsvp: { fallback: "omit", payload: { phone: "573000000000", message: "Confirmo mi asistencia a los XV de Alma." } },
    noviSignature,
  },
};

export const abundant: VinoEditorialData = {
  ...demo,
  publicFacts: { event: { ...demo.publicFacts.event, startsAt: "2027-10-16T16:20:00-05:00" } },
  assets: [{ role: "hero", path: "portrait.webp", src: "/invitation-releases/vino-editorial/v1/vino-editorial-hero.webp", alt: "Moño de satén, muestra vertical" }],
  content: {
    ...demo.content, hero: { title: "Mis XV", protagonist: "Alma María Alejandra de los Ángeles", hosts: "Familia Rivera" },
    moments: [{ kind: "ceremony", date: "2027-10-16", time: "16:20", venue: { name: "Capilla de muestra", address: "Medellín", map } }, ...demo.content.moments],
    transport: { meetingPoint: { name: "Plaza de muestra", mapsUrl: map.href }, departureAt: "2027-10-16T17:45:00-05:00", instructions: "Llega diez minutos antes." },
    details: { ...demo.content.details, reservedColors: { tokens: ["white", "gold"] }, note: "Hay parqueadero." },
    footer: { message: "¡Te espero!", hashtag: "#AlmaXV" },
  },
};
