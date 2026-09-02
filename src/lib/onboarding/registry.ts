import type { EventFormDefinition, FormField, FormSection, NavigationGraph } from "./types";

/** The boda journey branches after the guest-count checkpoint and later rejoins. */
const bodaNavigationGraph: NavigationGraph = {
  version: 1,
  start: "contact",
  review: "review",
  nodes: [
    { id: "contact", sectionId: "contact" },
    { id: "essentials", sectionId: "event-essentials" },
    { id: "logistics", sectionId: "event-logistics" },
    { id: "large-party", sectionId: "large-party" },
    { id: "intimate-party", sectionId: "intimate-party" },
    { id: "story", sectionId: "content-story" },
    { id: "details", sectionId: "content-details" },
    { id: "review", sectionId: "revisar", terminal: "revisar" },
  ],
  edges: [
    {
      from: "logistics",
      to: "large-party",
      priority: 1,
      when: { in: { field: "guestCount", values: ["100", "120", "150", "200"] } },
    },
    { from: "contact", to: "essentials", priority: 1 },
    { from: "essentials", to: "logistics", priority: 1 },
    { from: "logistics", to: "intimate-party", priority: 2 },
    { from: "large-party", to: "story", priority: 1 },
    { from: "intimate-party", to: "story", priority: 1 },
    { from: "story", to: "details", priority: 1 },
    { from: "details", to: "review", priority: 1 },
  ],
};

/**
 * Central declarative event-form registry (design D1 — approach A).
 *
 * ONE source of truth: a shared base definition (groups A + B) plus per-type
 * deltas merged by `getEventFormDefinition(eventType)`. The form is
 * template-agnostic (the template is chosen inside the wizard) and capability-
 * filtered (D4) — never duplicated per template.
 *
 * Field ids are the STABLE contract: they become `events.form_answers` keys,
 * the transform's projection map (design D5) and the wizard's e2e anchors.
 */

export const baseEventFormDefinition: EventFormDefinition = {
  sections: [
    {
      id: "contact",
      label: "Empecemos por ti",
      fields: [],
    },
    {
      id: "event-essentials",
      label: "Lo esencial",
      fields: [
        {
          id: "celebrant",
          label: "Nombre del evento o protagonistas",
          control: "text",
          required: true,
          maxLength: 100,
          mapsTo: "event.protagonists",
          placeholder: "Ej.: Ana y Luis",
        },
        {
          id: "date",
          label: "Fecha",
          control: "date",
          required: true,
          mapsTo: "event.date",
          help: "Formato AAAA-MM-DD",
        },
        {
          id: "time",
          label: "Hora",
          control: "time",
          mapsTo: "event.time",
        },
      ],
    },
    {
      id: "event-logistics",
      label: "Lugar y asistentes",
      fields: [
        { id: "location", label: "Lugar", control: "text", maxLength: 200, mapsTo: "event.location", placeholder: "Ej.: Salón Central" },
        { id: "address", label: "Dirección", control: "text", maxLength: 200, mapsTo: "location.address" },
        {
          id: "guestCount",
          label: "Cantidad de invitados",
          control: "text",
          maxLength: 5,
          help: "Solo números, hasta 5 dígitos",
        },
      ],
    },
    {
      id: "content-story",
      label: "Tu historia",
      fields: [
        {
          id: "hosts",
          label: "Anfitriones",
          control: "text",
          maxLength: 100,
          capability: "hosts",
        },
        {
          id: "message",
          label: "Mensaje",
          control: "textarea",
          maxLength: 500,
          mapsTo: "intro.story",
        },
        {
          id: "welcome",
          label: "Bienvenida",
          control: "text",
          maxLength: 200,
          mapsTo: "hero.subtitle",
        },
        {
          id: "celebrationInfo",
          label: "Detalles de la celebración",
          control: "textarea",
          maxLength: 500,
          mapsTo: "event.description",
        },
      ],
    },
    {
      id: "content-details",
      label: "Últimos detalles",
      fields: [
        { id: "additionalInfo", label: "Información adicional", control: "textarea", maxLength: 500, mapsTo: "event.description" },
        { id: "dressCode",
          label: "Código de vestimenta",
          control: "text",
          maxLength: 200,
          capability: "dress_code",
        },
        {
          id: "gifts",
          label: "Regalos o mesa de regalos",
          control: "textarea",
          maxLength: 500,
          capability: "gifts",
        },
        {
          id: "rsvp",
          label: "Confirmación de asistencia (RSVP)",
          control: "toggle",
          capability: "rsvp",
          mapsTo: "rsvp.enabled",
        },
      ],
    },
  ],
};

/**
 * Per-type deltas. Each delta only ADDS fields (append into the matching base
 * section, overriding a same-id base field). Groups C/D are deferred (Slice 4).
 */
export const eventTypeDeltas: Record<string, EventFormDefinition> = {
  boda: {
    graph: bodaNavigationGraph,
    sections: [
      {
        id: "event-essentials",
        label: "Lo esencial",
        fields: [
          {
            id: "coupleNames",
            label: "Nombres de los novios",
            control: "text",
            // WU-3 user decision (review carry): protagonists are a boda
            // ESSENTIAL — the delta REQUIRES coupleNames (base celebrant is
            // superseded, so boda without protagonists must fail validation).
            // Composes with D6: required is UX per section (ungated — unlike
            // package-gated fields, it is required for EVERY boda package).
            required: true,
            maxLength: 100,
            mapsTo: "event.protagonists",
            placeholder: "Ej.: Ana y Luis",
            // Supersedes the base `celebrant` field (WU-2 review carry): both
            // project to event.protagonists — rendering both would drift
            // A.celebrant vs C.protagonists. The wizard hides the replaced base.
            replaces: "celebrant",
          },
        ],
      },
      {
        id: "content-story",
        label: "Tu historia",
        fields: [
          {
            id: "ceremonyInfo",
            label: "Información de la ceremonia",
            control: "textarea",
            maxLength: 500,
            mapsTo: "event.description",
          },
        ],
      },
      {
        id: "large-party",
        label: "Celebración grande",
        fields: [
          {
            id: "largePartyNotes",
            label: "Detalles de la celebración grande",
            control: "textarea",
            maxLength: 500,
          },
        ],
      },
      {
        id: "intimate-party",
        label: "Celebración íntima",
        fields: [
          {
            id: "intimatePartyNotes",
            label: "Detalles de la celebración íntima",
            control: "textarea",
            maxLength: 500,
          },
        ],
      },
    ],
  },
};

/**
 * Pure merge: later definitions append fields into earlier sections (fields
 * with the same id are overridden, never duplicated). Inputs are never
 * mutated; every section/field in the result is a fresh copy.
 */
export function mergeFormDefinitions(
  ...defs: EventFormDefinition[]
): EventFormDefinition {
  const sections = new Map<string, FormSection>();
  for (const def of defs) {
    for (const section of def.sections) {
      const existing = sections.get(section.id);
      if (!existing) {
        sections.set(section.id, { ...section, fields: [...section.fields] });
        continue;
      }
      const fields = new Map<string, FormField>(existing.fields.map((f) => [f.id, f]));
      for (const field of section.fields) fields.set(field.id, field);
      sections.set(section.id, { ...existing, fields: [...fields.values()] });
    }
  }
  const graph = [...defs].reverse().find((definition) => definition.graph)?.graph;
  return graph ? { sections: [...sections.values()], graph } : { sections: [...sections.values()] };
}

/**
 * Resolve the merged definition for an event type. Types without a registered
 * delta resolve to the base (new types require schema + RPC + CHECK updates —
 * out of scope). Returns a fresh clone so callers can never mutate the shared
 * base.
 */
export function getEventFormDefinition(eventType: string): EventFormDefinition {
  const delta = eventTypeDeltas[eventType];
  return delta
    ? mergeFormDefinitions(baseEventFormDefinition, delta)
    : mergeFormDefinitions(baseEventFormDefinition);
}

/** Every field id across the base + registered deltas (schema/transform super-set). */
export function allRegisteredFieldIds(): string[] {
  const merged = mergeFormDefinitions(baseEventFormDefinition, ...Object.values(eventTypeDeltas));
  return merged.sections.flatMap((s) => s.fields.map((f) => f.id));
}
