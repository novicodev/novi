/** Synthetic sources, compiled in tests/QA; never a production selection source. */
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import type { CompileLuzInput } from "./compile";

const address = "Dirección por confirmar";

export function luzDeGraciaFixtureInput(reduced = false): CompileLuzInput {
  return {
    projectId: reduced ? "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" : "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    factsRevision: 1,
    capturedAt: "2026-10-30T12:00:00-05:00",
    event: {
      name: reduced ? "Primera Comunión de María Isabella de los Ángeles" : "Primera Comunión de María Isabella",
      slug: reduced ? "luz-de-gracia-sintetica-b" : "luz-de-gracia-sintetica-a",
      type: "first-communion",
      timeZone: "America/Bogota",
    },
    facts: {
      protagonist: reduced ? "María Isabella de los Ángeles" : "María Isabella",
      ...(reduced ? {} : {
        message: "Con alegría en mi corazón, quiero compartir contigo este día tan especial.",
        note: "Tu presencia es el mejor regalo. Gracias por acompañarme en este día.",
      }),
      ceremony: {
        date: "2027-05-23",
        time: "10:00",
        venueName: "Capilla de la Luz (lugar ficticio)",
        address,
        map: { provider: "google-maps", href: "https://www.google.com/maps/search/?api=1&query=iglesia" },
      },
      ...(reduced ? {} : {
        reception: {
          date: "2027-05-23",
          time: "12:30",
          venueName: "Salón Los Olivos (lugar ficticio)",
          address,
          map: { provider: "google-maps", href: "https://www.google.com/maps/search/?api=1&query=salon+de+eventos" },
        },
      }),
    },
    settings: {
      revision: 1,
      release: { implementationKey: "luz-de-gracia", version: 1 },
      variant: "arco-eucaristico",
      palette: "marfil-oro",
      typography: "cormorant-dm-sans",
    },
    commercialAccess: resolveCommercialAccess({}),
    capabilityPayloads: { countdown: { target: "event-start" } },
  };
}
