import type { AnswersTree } from "./types";
import { ProjectBriefContentSchemaV3 } from "@/lib/project-brief/definition";

export type ReadinessItem = { code: string; label: string; field?: string };

export type XvReadiness = {
  readyForDesign: boolean;
  readyForPublication: boolean;
  designBlockers: ReadinessItem[];
  productionPending: ReadinessItem[];
  capabilityBlockers: {
    maps: ReadinessItem[];
    rsvp: ReadinessItem[];
    ceremony: ReadinessItem[];
  };
  publicationBlockers: ReadinessItem[];
};

function missing(answers: AnswersTree, field: string): boolean {
  const value = answers[field];
  return value === undefined || (typeof value === "string" && value.trim() === "");
}

function item(code: string, label: string, field?: string): ReadinessItem {
  return { code, label, ...(field ? { field } : {}) };
}

/**
 * XV readiness deliberately distinguishes a useful first design brief from a
 * publishable invitation. Unknown facts remain absent and become actionable
 * production pendings; this function never manufactures placeholder facts.
 */
export function evaluateXvReadiness(input: {
  answers: AnswersTree;
  brief?: Record<string, unknown> | null;
  capabilities?: readonly string[];
}): XvReadiness {
  const { answers } = input;
  const capabilities = new Set(input.capabilities ?? []);
  const designBlockers: ReadinessItem[] = [];
  if (missing(answers, "xvDisplayName")) {
    designBlockers.push(item("display_name", "Falta el nombre como debe aparecer", "xvDisplayName"));
  }
  const brief = ProjectBriefContentSchemaV3.safeParse(input.brief ?? {});
  if (!brief.success) {
    designBlockers.push(item("creative_direction", "Falta completar la dirección creativa"));
  }

  const productionPending: ReadinessItem[] = [];
  for (const [field, label] of [
    ["xvDate", "Confirmar la fecha"],
    ["receptionVenue", "Confirmar el lugar de la recepción"],
    ["receptionAddress", "Confirmar la dirección de la recepción"],
    ["receptionTime", "Confirmar la hora de la recepción"],
  ] as const) {
    if (missing(answers, field)) productionPending.push(item(field, label, field));
  }

  const ceremony: ReadinessItem[] = [];
  if (missing(answers, "hasReligiousCeremony") || answers.hasReligiousCeremony === "undecided") {
    ceremony.push(item("ceremony_decision", "Confirmar si habrá ceremonia religiosa", "hasReligiousCeremony"));
  } else if (answers.hasReligiousCeremony === "yes") {
    for (const [field, label] of [
      ["ceremonyVenue", "Confirmar el lugar de la ceremonia"],
      ["ceremonyAddress", "Confirmar la dirección de la ceremonia"],
      ["ceremonyTime", "Confirmar la hora de la ceremonia"],
    ] as const) {
      if (missing(answers, field)) ceremony.push(item(field, label, field));
    }
  }

  const maps: ReadinessItem[] = [];
  if (answers.hasReligiousCeremony === "yes" && missing(answers, "ceremonyMapsUrl")) {
    maps.push(item("ceremony_maps", "Agregar el enlace de Maps de la ceremonia", "ceremonyMapsUrl"));
  }
  if (!missing(answers, "receptionVenue") && missing(answers, "receptionMapsUrl")) {
    maps.push(item("reception_maps", "Agregar el enlace de Maps de la recepción", "receptionMapsUrl"));
  }

  const rsvp: ReadinessItem[] = [];
  if (capabilities.has("rsvp") && answers.xvRsvp === true) {
    if (missing(answers, "xvRsvpPhone")) rsvp.push(item("rsvp_phone", "Agregar el WhatsApp para confirmar", "xvRsvpPhone"));
    if (missing(answers, "xvRsvpDeadline")) rsvp.push(item("rsvp_deadline", "Confirmar la fecha límite de RSVP", "xvRsvpDeadline"));
  }

  const publicationBlockers = [...designBlockers, ...productionPending, ...ceremony, ...maps, ...rsvp];
  return {
    readyForDesign: designBlockers.length === 0,
    readyForPublication: publicationBlockers.length === 0,
    designBlockers,
    productionPending: [...productionPending, ...ceremony, ...maps, ...rsvp],
    capabilityBlockers: { maps, rsvp, ceremony },
    publicationBlockers,
  };
}
