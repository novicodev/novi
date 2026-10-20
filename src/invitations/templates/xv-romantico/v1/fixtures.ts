/** Synthetic sources, compiled in tests/QA; never a production selection source. */
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import type { CompileXvRomanticoInput } from "./compile";

export function xvRomanticoFixtureInput(reduced = false): CompileXvRomanticoInput {
  const projectId = reduced ? "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" : "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  return {
    projectId,
    factsRevision: 1,
    correctedAnswers: {
      type: "xv",
      xvDisplayName: reduced ? "María Alejandra de los Ángeles" : "Lucía",
      xvDate: reduced ? "2027-11-20" : "2027-10-16",
      hasReligiousCeremony: "no",
      ...(reduced ? {} : {

        xvHosts: "Familia de muestra",
        xvTextMode: "have_text", xvTextAdjustment: "exact", xvWelcome: "Será una alegría compartir contigo esta noche y el inicio de una nueva etapa.",
        receptionMapsUrl: "https://maps.google.com/?q=Medellin",
        xvRsvpPhone: "+57 300 000 0000", xvRsvpDeadline: "2027-10-01",
        xvDressCode: "formal", xvDressCodeNotes: "Vestuario en tonos oscuros.",
        hasOrganizedTransport: "yes", transportMeetingPoint: "Plaza de las Acacias", transportAddress: "Calle de muestra 5, Medellín",
        transportMapsUrl: "https://maps.google.com/?q=Medellin", transportDepartureDate: "2027-10-16", transportDepartureTime: "17:00", transportInstructions: "Llega diez minutos antes de la salida.",
        xvGifts: "cash_envelopes", xvGiftDetails: "Tu presencia es el mejor regalo.",
      }),
      receptionTime: reduced ? "17:30" : "19:00",
      receptionVenue: reduced ? "Salón del Bosque" : "Jardín de los Encuentros",
      receptionAddress: reduced ? "Carrera de muestra 20, Bogotá" : "Avenida de muestra 12, Medellín",
    },
    event: { name: reduced ? "Los XV de María Alejandra" : "Los XV de Lucía", slug: reduced ? "romantico-sintetico-b" : "romantico-sintetico-a", type: "xv", timeZone: "America/Bogota" },
    settings: { revision: 1, release: { implementationKey: "xv-romantico", version: 1 }, variant: "jardin-floral", palette: "rosa-marfil", typography: "italianno-playfair", heroFocalPoint: "center" },
    commercialAccess: resolveCommercialAccess({}),
    capabilityPayloads: { countdown: { target: "event-start" } },
    assets: [{
      assetId: reduced ? "dddddddd-dddd-4ddd-8ddd-dddddddddddd" : "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      projectId, purpose: "invitation", usageConsentAt: "2026-10-14T12:00:00-05:00",
      intent: "hero", alt: reduced ? "Retrato sintético con vestido lavanda" : "Retrato sintético con vestido rosa", order: 0,
    }],
    capturedAt: "2026-10-14T12:00:00-05:00",
  };
}
