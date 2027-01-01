/** Synthetic onboarding answers of a wedding. Never a production selection source. */
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import type { CompileAzaharInput } from "./compile";
import { azaharManifest } from "./manifest";

export function azaharFixtureInput(reduced = false): CompileAzaharInput {
  const { release, variant, defaults } = azaharManifest, projectId = reduced ? "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" : "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  return {
    projectId,
    factsRevision: 1,
    correctedAnswers: {
      type: "boda",
      coupleNames: reduced ? "Luz & Leo" : "Elena y Tomás",
      date: "2027-11-13",
      time: reduced ? "17:30" : "18:30",
      location: "Casa Alhelí",
      address: "Carrera de muestra 18, Medellín",
      ceremonyType: reduced ? "none" : "civil",
      ...(reduced ? {} : {
        mapsUrl: "https://maps.app.goo.gl/MuestraRecepcion",
        ceremonyVenue: "Jardín Las Acacias", ceremonyAddress: "Calle de muestra 9, Medellín", ceremonyTime: "16:30", ceremonyMapsUrl: "https://maps.google.com/?q=Medellin",
        message: "Queremos celebrarlo con la gente que nos ha visto crecer.", hosts: "Marta y Juan, Rosa y Pedro", coupleStory: "Nos conocimos en una parada de bus.", storyFigures: "beach|dog|coffee", storyPhrase_beach: "Palomino, donde nos conocimos", storyPhrase_dog: "Luna, que llegó antes que los muebles",
        dressCode: "formal", dressCodeNotes: "Vestido largo y corbata", hasReservedColors: "yes", reservedColors: "white|gold", reservedColorsOther: "oliva", children: "adults_only",
        gifts: "external_registry", giftRegistryUrl: "https://tienda.example/lista/elena-y-tomas", giftDetails: "Gracias por pensar en nosotros.",
        rsvpPhone: "+57 300 000 0000", rsvpDeadline: "2027-10-23", additionalInfo: "Hay parqueadero en la entrada de la casa.",
      }),
    },
    event: { name: reduced ? "Boda de Luz y Leo" : "Boda de Elena y Tomás", slug: reduced ? "azahar-sintetico-b" : "azahar-sintetico-a", type: "boda", timeZone: "America/Bogota" },
    settings: { revision: 1, release, variant, ...defaults },
    commercialAccess: resolveCommercialAccess({}),
    capabilityPayloads: { countdown: { target: "event-start" } },
    assets: [{
      assetId: reduced ? "dddddddd-dddd-4ddd-8ddd-dddddddddddd" : "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      projectId, purpose: "invitation", usageConsentAt: "2027-01-01T12:00:00-05:00", intent: "hero", alt: "Dos argollas sobre una mesa", order: 0,
    }],
    capturedAt: "2027-01-01T12:00:00-05:00",
  };
}
