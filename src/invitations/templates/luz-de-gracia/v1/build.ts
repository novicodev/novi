import "server-only";
import { defineBuild } from "../../defineTemplate";
import { luzFactsFromAnswers } from "./answers";
import { compileLuz, type CompileLuzInput } from "./compile";
import type { LuzProductionSettings } from "./schema";

export const luzDeGraciaV1Build = defineBuild({
  accepts: (sources): sources is CompileLuzInput => typeof sources === "object" && sources !== null && "facts" in sources && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "luz-de-gracia",
  compile: compileLuz,
  /** Luz compiles an explicit First Communion factual projection of the corrected answers. */
  fromCanonical: (sources, settings: LuzProductionSettings) => ({
    projectId: sources.projectId,
    factsRevision: sources.factsRevision,
    capturedAt: sources.capturedAt,
    event: { ...sources.event, type: "first-communion" as const, timeZone: "America/Bogota" as const },
    facts: luzFactsFromAnswers(sources.correctedAnswers),
    settings,
    commercialAccess: sources.commercialAccess,
    capabilityPayloads: sources.capabilityPayloads,
  }),
});
