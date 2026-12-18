import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import type { CompileInvitationConfigV1Input } from "./compile";

const projectId = "11111111-1111-4111-8111-111111111111";

/** Synthetic brief-driven sources; the reduced variant has no media or guest capabilities. */
export function sharedRuntimeFixtureInput(reduced = false): CompileInvitationConfigV1Input {
  return {
    projectId,
    factsRevision: 4,
    correctedAnswers: {
      type: "xv",
      xvDisplayName: reduced ? "Lucía" : "Valentina",
      xvDate: "2027-05-15",
      hasReligiousCeremony: "no",
      receptionVenue: "Casa Loma",
      receptionAddress: "Calle 1 # 2-3",
      receptionTime: "19:00",
      xvTextMode: "have_text",
      xvTextAdjustment: "exact",
      xvWelcome: "Acompáñanos a celebrar.",
    },
    event: { name: reduced ? "Los quince de Lucía" : "Los quince de Valentina", slug: reduced ? "lucia-xv" : "valentina-xv", type: "xv", timeZone: "America/Bogota" },
    brief: {
      definitionId: "brief-v3",
      definitionVersion: 3,
      revision: 2,
      title: "XV de Valentina",
      summary: "Jardín íntimo",
      content: { world: "jardin_encantado", sensations: ["intima", "delicada"] },
    },
    commercialAccess: resolveCommercialAccess({
      projectGrants: reduced ? [] : ["noviRsvp", "guestManagement"].map((entitlement) => ({ entitlement, source: "manual-grant" as const })),
    }),
    capabilityPayloads: {
      countdown: { target: "event-start" },
      ...(reduced ? {} : { guestPersonalization: { source: "invitation-token" as const } }),
    },
    assets: reduced ? [] : [{
      assetId: "22222222-2222-4222-8222-222222222222",
      projectId,
      purpose: "invitation",
      usageConsentAt: "2026-09-24T12:00:00.000Z",
      intent: "hero",
      alt: "Retrato de Valentina",
      order: 0,
    }],
    capturedAt: "2026-09-24T14:00:00-05:00",
  };
}
