import { firstCommunionChronology } from "./firstCommunion";
import { wizardDefinition, validateSection } from "./wizard";
import { visibleFields } from "./graph";
import type { AnswersTree, EventFormDefinition, FormField } from "./types";
import { resolveXvRsvpMode } from "./capabilities";

/** Every section of the definition, then the photos and the review. */
export function productionSteps(eventType: string, definition: EventFormDefinition): string[] {
  return [...definition.sections.map((section) => section.id), ...(eventType === "first-communion" ? [] : ["assets"]), "revisar"];
}

/** The client writes these by hand: the capture view checks them, the stored contract stays permissive. */
const XV_INPUTS: Record<string, Partial<FormField>> = {
  xvDisplayName: { label: "Nombre de la quinceañera", help: "Escríbelo como debe aparecer en la invitación." },
  xvHosts: { label: "Quiénes invitan (opcional)", help: undefined },
  xvRsvpPhone: { control: "phone", label: "WhatsApp que recibe las confirmaciones", placeholder: "Ej.: 300 123 4567", help: "Tus invitados escriben a este número al tocar «Confirmar». Si es de otro país, empieza por el indicativo, como +1." },
  xvRsvpDeadline: { label: "Fecha límite para confirmar (opcional)", help: undefined },
  xvDressCodeNotes: { label: "Otra indicación de vestuario (opcional)", placeholder: "Ej.: vestido largo y corbata" },
  xvGiftDetails: { label: "Detalles sobre los regalos (opcional)", placeholder: "Ej.: habrá un cofre para los sobres" },
  xvReservedColors: { label: "¿Qué colores deben evitar los invitados?" },
  xvReservedColorsOther: { label: "Otro color (opcional)" },
  xvGuestInstructions: { label: "Algo más que deban saber (opcional)", help: "Por ejemplo, número de pases, solo adultos o dónde parquear." },
  ...Object.fromEntries(["ceremonyMapsUrl", "receptionMapsUrl", "transportMapsUrl"].map((id) => [id, {
    control: "maps" as const,
    label: id === "transportMapsUrl" ? "Enlace de Google Maps" : "Enlace de Google Maps (opcional)",
    placeholder: "https://maps.app.goo.gl/…",
    help: "En Google Maps, abre el lugar, toca Compartir y copia el enlace. Con él sale el botón «Cómo llegar».",
  }])),
};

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
    return field ? [{ ...field, ...(eventType === "xv" ? XV_INPUTS[id] : {}), required: required.includes(id) || field.required }] : [];
  });
  if (eventType === "xv") {
    const message = pick(["xvHosts", "xvWelcome", "xvMusicInfo"], ["xvMusicInfo"]).map((field) => ({ ...field, visibleWhen: undefined, ...(field.id === "xvWelcome" ? { label: "Frase o mensaje (opcional)" } : {}) }));
    const guests = pick(["xvDressCode", "xvDressCodeNotes", "xvHasReservedColors", "xvReservedColors", "xvReservedColorsOther", "xvGifts", "xvGiftDetails", "xvRsvpPhone", ...(resolveXvRsvpMode(capabilities) ? ["xvRsvpDeadline"] : []), "xvGuestInstructions"]);
    return { sections: [
      { id: "xv-essentials", label: "Datos", title: ["La", "quinceañera"], description: "Con esto empieza la invitación.", fields: pick(["xvDisplayName", "xvDate"], ["xvDate"]).map((field) => field.id === "xvDate" ? { ...field, help: undefined } : field) },
      { id: "xv-celebration", label: "Celebración", title: ["La", "celebración"], description: "Dónde y a qué hora es.", groups: original.sections.find((section) => section.id === "xv-celebration")?.groups, fields: pick(["hasReligiousCeremony", "ceremonyVenue", "ceremonyAddress", "ceremonyTime", "ceremonyMapsUrl", "receptionVenue", "receptionAddress", "receptionTime", "receptionMapsUrl", "hasOrganizedTransport", "transportMeetingPoint", "transportAddress", "transportMapsUrl", "transportDepartureDate", "transportDepartureTime", "transportInstructions"], ["ceremonyVenue", "ceremonyAddress", "ceremonyTime", "receptionVenue", "receptionAddress", "receptionTime"]) },
      // Keeps the id of the former single content step: a client who stopped there resumes here.
      { id: "xv-content", label: "Mensaje", title: ["El", "mensaje"], description: "Lo que leerán al abrir la invitación.", fields: message },
      { id: "xv-guests", label: "Invitados", title: ["Tus", "invitados"], description: "Vestuario, regalos y confirmación.", fields: guests, groups: [
        { title: "Vestuario", fieldIds: ["xvDressCode", "xvDressCodeNotes", "xvHasReservedColors", "xvReservedColors", "xvReservedColorsOther"] },
        { title: "Regalos", fieldIds: ["xvGifts", "xvGiftDetails"] },
        { title: "Confirmación y otros detalles", fieldIds: ["xvRsvpPhone", "xvRsvpDeadline", "xvGuestInstructions"] },
      ] },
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
