import { firstCommunionChronology } from "./firstCommunion";
import { wizardDefinition, validateSection } from "./wizard";
import { visibleFields } from "./graph";
import type { AnswersTree, EventFormDefinition, FormField } from "./types";
import { resolveXvRsvpMode } from "./capabilities";

export const productionSteps = ["xv-essentials", "xv-celebration", "xv-content", "assets", "revisar"];

/** A capture view over existing answer IDs, never a second persisted config. */
export function productionDefinition(eventType: string, capabilities: readonly string[], catalogDesignId?: string | null): EventFormDefinition {
  const original = wizardDefinition(eventType, capabilities, catalogDesignId);
  if (eventType === "first-communion") {
    const ids = ["xv-essentials", "xv-celebration", "xv-content"];
    return { sections: original.sections.map((section, index) => ({ ...section, id: ids[index] })) };
  }
  const fields = new Map(original.sections.flatMap((section) => section.fields.map((field) => [field.id, field] as const)));
  const pick = (ids: string[], required: string[] = []): FormField[] => ids.flatMap((id) => {
    const field = fields.get(id);
    return field ? [{ ...field, required: required.includes(id) || field.required }] : [];
  });
  if (eventType === "xv") {
    const content = pick(["xvHosts", "xvWelcome", "xvDressCode", "xvDressCodeNotes", "xvHasReservedColors", "xvReservedColors", "xvReservedColorsOther", "xvGifts", "xvGiftDetails", "xvGuestInstructions", "xvMusicInfo", "xvRsvpPhone"]);
    const welcome = content.find((field) => field.id === "xvWelcome");
    if (welcome) { welcome.label = "Frase o mensaje (opcional)"; welcome.visibleWhen = undefined; }
    const music = content.find((field) => field.id === "xvMusicInfo");
    if (music) { music.visibleWhen = undefined; music.required = true; }
    if (resolveXvRsvpMode(capabilities)) content.push(...pick(["xvRsvpDeadline"]));
    return { sections: [
      { id: "xv-essentials", label: "Datos", fields: pick(["xvDisplayName", "xvDate"], ["xvDate"]).map((field) => ({ ...field, help: undefined })) },
      { id: "xv-celebration", label: "Celebración", fields: pick(["hasReligiousCeremony", "ceremonyVenue", "ceremonyAddress", "ceremonyTime", "ceremonyMapsUrl", "receptionVenue", "receptionAddress", "receptionTime", "receptionMapsUrl", "hasOrganizedTransport", "transportMeetingPoint", "transportAddress", "transportMapsUrl", "transportDepartureDate", "transportDepartureTime", "transportInstructions"], ["ceremonyVenue", "ceremonyAddress", "ceremonyTime", "receptionVenue", "receptionAddress", "receptionTime"]) },
      { id: "xv-content", label: "Contenido", fields: content },
    ] };
  }
  // Other event types retain their established number of locations and IDs.
  const all = [...fields.values()];
  const dataIds = ["celebrant", "coupleNames", "birthdayName", "eventName", "date", "eventDate", "age"];
  const celebrationIds = ["time", "location", "address", "mapsUrl", "hasReligiousCeremony", "ceremonyVenue", "ceremonyAddress", "ceremonyTime", "ceremonyMapsUrl", "receptionVenue", "receptionAddress", "receptionTime", "receptionMapsUrl", "ceremonyInfo"];
  const used = new Set([...dataIds, ...celebrationIds]);
  return { sections: [
    { id: "xv-essentials", label: "Datos", fields: pick(dataIds) },
    { id: "xv-celebration", label: "Celebración", fields: pick(celebrationIds) },
    { id: "xv-content", label: "Contenido", fields: all.filter((field) => !used.has(field.id) && !["guestCount", "largePartyNotes", "intimatePartyNotes"].includes(field.id)) },
  ] };
}

export function validateProductionAnswers(eventType: string, capabilities: readonly string[], answers: AnswersTree, catalogDesignId?: string | null) {
  const issues = productionDefinition(eventType, capabilities, catalogDesignId).sections.flatMap((section) =>
    validateSection(visibleFields(section.fields, answers), answers).map((issue) => ({ ...issue, sectionId: section.id, label: section.fields.find((field) => field.id === issue.path)?.label ?? "Información del evento" })),
  );
  return eventType === "first-communion"
    ? [...issues, ...firstCommunionChronology(answers).map((issue) => ({ ...issue, sectionId: "xv-celebration", label: "Hora de la recepción" }))]
    : issues;
}
