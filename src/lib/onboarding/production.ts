import { firstCommunionChronology } from "./firstCommunion";
import { wizardDefinition, validateSection } from "./wizard";
import { visibleFields } from "./graph";
import type { AnswersTree, EventFormDefinition, FormField } from "./types";
import { resolveXvRsvpMode } from "./capabilities";
import { STORY_FIGURES, storyPhraseId } from "./storyFigures";

/** Every section of the definition, then the photos and the review. */
export function productionSteps(eventType: string, definition: EventFormDefinition): string[] {
  return [...definition.sections.map((section) => section.id), ...(eventType === "first-communion" ? [] : ["assets"]), "revisar"];
}

const RSVP_PHONE: Partial<FormField> = { control: "phone", label: "WhatsApp que recibe las confirmaciones", placeholder: "Ej.: 300 123 4567", help: "Tus invitados escriben a este número al tocar «Confirmar». Si es de otro país, empieza por el indicativo, como +1." };
const MAPS_LINK: Partial<FormField> = {
  control: "maps",
  label: "Enlace de Google Maps (opcional)",
  placeholder: "https://maps.app.goo.gl/…",
  help: "En Google Maps, abre el lugar, toca Compartir y copia el enlace. Con él sale el botón «Cómo llegar».",
};

/** The client writes these by hand: the capture view checks them, the stored contract stays permissive. */
const XV_INPUTS: Record<string, Partial<FormField>> = {
  xvDisplayName: { label: "Nombre de la quinceañera", help: "Escríbelo como debe aparecer en la invitación." },
  xvHosts: { label: "Quiénes invitan (opcional)", help: undefined },
  xvRsvpPhone: RSVP_PHONE,
  xvRsvpDeadline: { label: "Fecha límite para confirmar (opcional)", help: undefined },
  xvDressCodeNotes: { label: "Otra indicación de vestuario (opcional)", placeholder: "Ej.: vestido largo y corbata" },
  xvGiftDetails: { label: "Detalles sobre los regalos (opcional)", placeholder: "Ej.: habrá un cofre para los sobres" },
  xvReservedColors: { label: "¿Qué colores deben evitar los invitados?" },
  xvReservedColorsOther: { label: "Otro color (opcional)" },
  xvGuestInstructions: { label: "Algo más que deban saber (opcional)", help: "Por ejemplo, número de pases, solo adultos o dónde parquear." },
  ceremonyMapsUrl: MAPS_LINK,
  receptionMapsUrl: MAPS_LINK,
  transportMapsUrl: { ...MAPS_LINK, label: "Enlace de Google Maps" },
};

const WEDDING_INPUTS: Record<string, Partial<FormField>> = {
  coupleNames: { label: "Nombres de los dos", help: "En el orden en que quieren aparecer." },
  date: { label: "Fecha de la boda", help: undefined },
  ceremonyMapsUrl: MAPS_LINK,
  mapsUrl: MAPS_LINK,
  message: { label: "Frase o mensaje (opcional)" },
  hosts: { label: "Padres o quienes invitan (opcional)", placeholder: "Ej.: Marta y Juan, Rosa y Pedro" },
  coupleStory: { label: "Su historia (opcional)", help: "En pocas líneas: cómo se conocieron o cómo fue la propuesta." },
  storyFigures: { label: "¿Qué figuras cuentan su historia? (opcional)", help: "Escojan hasta tres, en el orden en que quieren verlas." },
  ...Object.fromEntries(STORY_FIGURES.map(({ id, about }) => [storyPhraseId(id), { label: `Una frase sobre ${about} (opcional)` }])),
  dressCode: { label: "Código de vestimenta" },
  dressCodeNotes: { label: "Otra indicación de vestuario (opcional)", placeholder: "Ej.: vestido largo y corbata" },
  reservedColorsOther: { label: "Otro color (opcional)", placeholder: "Ej.: lila" },
  giftRegistryUrl: { placeholder: "https://…", help: "Ábrela en la página de la tienda y copia la dirección." },
  giftDetails: { label: "Detalles sobre los regalos (opcional)", placeholder: "Ej.: habrá un cofre para los sobres" },
  rsvpPhone: { ...RSVP_PHONE, help: RSVP_PHONE.help?.replace("Tus", "Sus") },
  rsvpDeadline: { label: "Fecha límite para confirmar (opcional)" },
  additionalInfo: { label: "Algo más que deban saber (opcional)", help: "Por ejemplo, número de pases o dónde parquear." },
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
    return field ? [{ ...field, ...(eventType === "xv" ? XV_INPUTS[id] : eventType === "boda" ? WEDDING_INPUTS[id] : {}), required: required.includes(id) || field.required }] : [];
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
  if (eventType === "boda") {
    return { sections: [
      { id: "xv-essentials", label: "Datos", title: ["La", "pareja"], description: "Con esto empieza la invitación.", fields: pick(["coupleNames", "date"]) },
      { id: "xv-celebration", label: "Celebración", title: ["La", "celebración"], description: "Dónde y a qué hora es.", fields: pick(["ceremonyType", "ceremonyVenue", "ceremonyAddress", "ceremonyTime", "ceremonyMapsUrl", "location", "address", "time", "mapsUrl"], ["ceremonyType", "ceremonyVenue", "ceremonyAddress", "ceremonyTime", "location", "address", "time"]), groups: [
        { title: "Ceremonia", fieldIds: ["ceremonyVenue", "ceremonyAddress", "ceremonyTime", "ceremonyMapsUrl"] },
        { title: "Recepción", fieldIds: ["location", "address", "time", "mapsUrl"] },
      ] },
      { id: "xv-content", label: "Mensaje", title: ["El", "mensaje"], description: "Lo que leerán al abrir la invitación.", fields: pick(["message", "hosts", "coupleStory", "storyFigures", ...STORY_FIGURES.map(({ id }) => storyPhraseId(id)), "musicInfo"], ["musicInfo"]) },
      { id: "xv-guests", label: "Invitados", title: ["Sus", "invitados"], description: "Vestuario, regalos y confirmación.", fields: pick(["dressCode", "dressCodeNotes", "hasReservedColors", "reservedColors", "reservedColorsOther", "gifts", "giftRegistryUrl", "giftDetails", "rsvpPhone", ...(resolveXvRsvpMode(capabilities) ? ["rsvpDeadline"] : []), "children", "additionalInfo"], ["giftRegistryUrl", "rsvpPhone"]), groups: [
        { title: "Vestuario", fieldIds: ["dressCode", "dressCodeNotes", "hasReservedColors", "reservedColors", "reservedColorsOther"] },
        { title: "Regalos", fieldIds: ["gifts", "giftRegistryUrl", "giftDetails"] },
        { title: "Confirmación y otros detalles", fieldIds: ["rsvpPhone", "rsvpDeadline", "children", "additionalInfo"] },
      ] },
    ] };
  }
  // Other event types retain their established number of locations and IDs.
  const all = [...fields.values()];
  const dataIds = ["celebrant", "birthdayName", "eventName", "date", "eventDate", "age"];
  const celebrationIds = ["time", "location", "address", "mapsUrl", "hasReligiousCeremony", "ceremonyVenue", "ceremonyAddress", "ceremonyTime", "ceremonyMapsUrl", "receptionVenue", "receptionAddress", "receptionTime", "receptionMapsUrl"];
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
