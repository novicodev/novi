import type { EventFormDefinition, FormField } from "./types";

/** Event-owned facts. Template media and commercial addons do not belong here. */
const momentFields = (kind: "ceremony" | "reception"): FormField[] => {
  const ceremony = kind === "ceremony";
  const visibleWhen = { in: { field: "celebrationMoments", values: ["both", kind] } };
  return [
    { id: `${kind}Date`, label: ceremony ? "Fecha de la ceremonia" : "Fecha de la recepción", control: "date" },
    { id: `${kind}Time`, label: ceremony ? "Hora de la ceremonia" : "Hora de la recepción", control: "time" },
    { id: `${kind}Venue`, label: ceremony ? "Nombre de la iglesia" : "Nombre del lugar", control: "text", maxLength: 200 },
    { id: `${kind}Address`, label: "Dirección o indicaciones para llegar", control: "text", maxLength: 200 },
    { id: `${kind}MapsUrl`, label: "Enlace de Google Maps (opcional)", control: "text", maxLength: 500 },
  ].map((field) => ({ ...field, control: field.control as FormField["control"], visibleWhen, required: !field.id.endsWith("MapsUrl") }));
};

export const firstCommunionDefinition: EventFormDefinition = {
  sections: [
    { id: "event-essentials", label: "Su Primera Comunión", fields: [
      { id: "celebrant", label: "Nombre del niño o niña", control: "text", required: true, maxLength: 100 },
    ] },
    { id: "event-logistics", label: "La celebración", fields: [
      { id: "celebrationMoments", label: "¿Qué momentos compartiremos?", control: "segmented", required: true, options: [
        { value: "both", label: "Ceremonia y recepción" },
        { value: "ceremony", label: "Solo ceremonia" },
        { value: "reception", label: "Solo recepción" },
      ] },
      ...momentFields("ceremony"), ...momentFields("reception"),
    ] },
    { id: "content-story", label: "Las personas y el mensaje", fields: [
      { id: "rsvpPhone", label: "WhatsApp para recibir confirmaciones", control: "text", maxLength: 100, capability: "whatsappRsvp" },
      { id: "parents", label: "Padres (opcional)", control: "text", maxLength: 200 },
      { id: "godparents", label: "Padrinos (opcional)", control: "text", maxLength: 200 },
      { id: "message", label: "Mensaje de bienvenida (opcional)", control: "textarea", maxLength: 500 },
    ] },
  ],
};

/** Compare local wall times in the shared event timezone; never infer missing dates. */
export function firstCommunionChronology(answers: Record<string, unknown>) {
  if (answers.celebrationMoments !== "both") return [];
  const keys = ["ceremonyDate", "ceremonyTime", "receptionDate", "receptionTime"];
  if (!keys.every((key) => typeof answers[key] === "string" && answers[key])) return [];
  return `${answers.receptionDate}T${answers.receptionTime}` < `${answers.ceremonyDate}T${answers.ceremonyTime}`
    ? [{ path: "receptionTime", message: "La recepción debe comenzar después de la ceremonia." }] : [];
}
