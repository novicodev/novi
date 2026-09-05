import {
  CircleHelpIcon,
  CircleOffIcon,
  GemIcon,
  GiftIcon,
  MailIcon,
  ShirtIcon,
  SparklesIcon,
  UsersRoundIcon,
} from "lucide-react";
import type { EventFormDefinition, FormField, FormFieldOption, FormSection, NavigationGraph } from "./types";

export const GIFT_VISUAL_OPTIONS: FormFieldOption[] = [
  {
    value: "cash_envelopes",
    label: "Lluvia de sobres",
    description: "Los invitados pueden obsequiar dinero en sobres.",
    icon: MailIcon,
  },
  {
    value: "gift_registry",
    label: "Mesa de regalos",
    description: "Compartiremos una lista o sugerencias de regalos.",
    icon: GiftIcon,
  },
  {
    value: "both",
    label: "Ambas opciones",
    description: "Incluiremos lluvia de sobres y mesa de regalos.",
    icon: MailIcon,
    secondaryIcon: GiftIcon,
  },
  {
    value: "none",
    label: "No incluir regalos",
    description: "Preferimos no mencionar regalos en la invitación.",
    icon: CircleOffIcon,
  },
  {
    value: "undecided",
    label: "Aún no lo hemos definido",
    description: "Podremos decidirlo más adelante con el equipo de Novi.",
    icon: CircleHelpIcon,
  },
];

export const DRESS_CODE_VISUAL_OPTIONS: FormFieldOption[] = [
  {
    value: "formal",
    label: "Formal",
    description: "Vestido largo o de cóctel y traje formal.",
    icon: UsersRoundIcon,
    secondaryIcon: SparklesIcon,
  },
  {
    value: "semi_formal",
    label: "Semiformal",
    description: "Una opción elegante, con un poco más de libertad.",
    icon: ShirtIcon,
  },
  {
    value: "smart_casual",
    label: "Casual elegante",
    description: "Un look cuidado, cómodo y apropiado para celebrar.",
    icon: GemIcon,
  },
  {
    value: "unspecified",
    label: "Libre / sin código",
    description: "Cada invitado puede elegir cómo quiere vestirse.",
    icon: CircleOffIcon,
  },
];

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

/** XV has a structural ceremony decision; both paths rejoin at the reception. */
const xvNavigationGraph: NavigationGraph = {
  version: 1,
  start: "xv-essentials",
  review: "review",
  nodes: [
    { id: "xv-essentials", sectionId: "xv-essentials" },
    { id: "xv-ceremony-decision", sectionId: "xv-ceremony-decision" },
    { id: "xv-ceremony", sectionId: "xv-ceremony" },
    { id: "xv-reception", sectionId: "xv-reception" },
    { id: "xv-content", sectionId: "xv-content" },
    { id: "xv-details", sectionId: "xv-details" },
    { id: "xv-special", sectionId: "xv-special" },
    { id: "review", sectionId: "revisar", terminal: "revisar" },
  ],
  edges: [
    { from: "xv-essentials", to: "xv-ceremony-decision", priority: 1 },
    { from: "xv-ceremony-decision", to: "xv-ceremony", priority: 1, when: { equals: { field: "hasReligiousCeremony", value: "yes" } } },
    { from: "xv-ceremony-decision", to: "xv-reception", priority: 2 },
    { from: "xv-ceremony", to: "xv-reception", priority: 1 },
    { from: "xv-reception", to: "xv-content", priority: 1 },
    { from: "xv-content", to: "xv-details", priority: 1 },
    { from: "xv-details", to: "xv-special", priority: 1 },
    { from: "xv-special", to: "review", priority: 1 },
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
          label: "¿Cómo quieres que se vistan tus invitados?",
          control: "visual-choice",
          options: DRESS_CODE_VISUAL_OPTIONS,
          allowLegacyValue: true,
          maxLength: 200,
          capability: "dress_code",
        },
        {
          id: "gifts",
          label: "¿Qué quieres contar sobre los regalos?",
          control: "visual-choice",
          options: GIFT_VISUAL_OPTIONS,
          allowLegacyValue: true,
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
  xv: {
    graph: xvNavigationGraph,
    sections: [
      {
        id: "xv-essentials",
        label: "La quinceañera",
        fields: [
          { id: "xvFullName", label: "Nombre completo de la quinceañera", control: "text", required: true, maxLength: 100, placeholder: "Ej.: Valentina Gómez" },
          { id: "xvDisplayName", label: "¿Cómo quieres que aparezca su nombre en la invitación?", control: "text", required: true, maxLength: 100, mapsTo: "event.protagonists", placeholder: "Ej.: Valentina" },
          { id: "xvDate", label: "Fecha de los XV", control: "date", required: true, mapsTo: "event.date", help: "Formato AAAA-MM-DD" },
          { id: "parentNames", label: "Nombres de los padres", control: "text", maxLength: 200, placeholder: "Ej.: María Gómez y Carlos Pérez" },
          { id: "showParents", label: "¿Quieres mostrar los nombres de los padres?", control: "toggle" },
        ],
      },
      {
        id: "xv-ceremony-decision",
        label: "Ceremonia religiosa",
        fields: [
          { id: "hasReligiousCeremony", label: "¿Tu celebración tendrá ceremonia religiosa?", control: "select", required: true, options: [{ label: "Sí", value: "yes" }, { label: "No", value: "no" }] },
        ],
      },
      {
        id: "xv-ceremony",
        label: "La ceremonia",
        fields: [
          { id: "ceremonyVenue", label: "Nombre de la iglesia o lugar", control: "text", required: true, maxLength: 200 },
          { id: "ceremonyAddress", label: "Dirección", control: "text", required: true, maxLength: 200 },
          { id: "ceremonyTime", label: "Hora de la ceremonia", control: "time", required: true },
          { id: "ceremonyMapsUrl", label: "Enlace de Google Maps", control: "text", maxLength: 500, placeholder: "https://maps.google.com/..." },
        ],
      },
      {
        id: "xv-reception",
        label: "La recepción",
        fields: [
          { id: "receptionVenue", label: "Lugar de la recepción", control: "text", required: true, maxLength: 200, mapsTo: "event.location" },
          { id: "receptionAddress", label: "Dirección", control: "text", required: true, maxLength: 200, mapsTo: "location.address" },
          { id: "receptionTime", label: "Hora principal", control: "time", required: true, mapsTo: "event.time" },
          { id: "receptionMapsUrl", label: "Enlace de Google Maps", control: "text", maxLength: 500, mapsTo: "location.mapsUrl", placeholder: "https://maps.google.com/..." },
          { id: "xvGuestCount", label: "Cantidad aproximada de invitados", control: "text", maxLength: 5, help: "Solo números, hasta 5 dígitos" },
        ],
      },
      {
        id: "xv-content",
        label: "El mensaje de tu invitación",
        fields: [
          { id: "xvWelcome", label: "Mensaje o bienvenida", control: "textarea", maxLength: 500, mapsTo: "hero.subtitle" },
          { id: "xvDedication", label: "Dedicatoria", control: "textarea", maxLength: 500, mapsTo: "intro.story" },
          { id: "xvGuestInfo", label: "Información adicional para invitados", control: "textarea", maxLength: 500, mapsTo: "event.description" },
        ],
      },
      {
        id: "xv-details",
        label: "Detalles de la celebración",
        fields: [
          { id: "xvDressCode", label: "¿Cómo quieres que se vistan tus invitados?", control: "visual-choice", options: DRESS_CODE_VISUAL_OPTIONS, allowLegacyValue: true, maxLength: 200, capability: "dress_code" },
          { id: "xvRsvp", label: "¿Quieres confirmación de asistencia (RSVP)?", control: "toggle", capability: "rsvp", mapsTo: "rsvp.enabled" },
          { id: "xvRsvpDeadline", label: "Fecha límite de confirmación", control: "date", capability: "rsvp" },
          { id: "xvGifts", label: "¿Qué quieres contar sobre los regalos?", control: "visual-choice", options: GIFT_VISUAL_OPTIONS, allowLegacyValue: true, maxLength: 500, capability: "gifts" },
        ],
      },
      {
        id: "xv-special",
        label: "Personas y momentos especiales",
        fields: [
          { id: "momentEntrance", label: "Destacar la entrada de la quinceañera", control: "toggle" },
          { id: "momentWaltz", label: "Destacar el vals", control: "toggle" },
          { id: "momentDanceWithDad", label: "Destacar el baile con papá", control: "toggle" },
          { id: "momentDanceWithMom", label: "Destacar el baile con mamá", control: "toggle" },
          { id: "momentShoeChange", label: "Destacar el cambio de zapatillas", control: "toggle" },
          { id: "momentLastDoll", label: "Destacar la última muñeca", control: "toggle" },
          { id: "momentCrowning", label: "Destacar la coronación", control: "toggle" },
          { id: "momentToast", label: "Destacar el brindis", control: "toggle" },
          { id: "highlightedMoment", label: "¿Hay algún momento que deba destacarse especialmente?", control: "select", options: [{ label: "No", value: "none" }, { label: "Entrada", value: "entrance" }, { label: "Vals", value: "waltz" }, { label: "Baile con papá", value: "dance_with_dad" }, { label: "Baile con mamá", value: "dance_with_mom" }, { label: "Cambio de zapatillas", value: "shoe_change" }, { label: "Última muñeca", value: "last_doll" }, { label: "Coronación", value: "crowning" }, { label: "Brindis", value: "toast" }, { label: "Otro", value: "other" }] },
          { id: "otherSpecialMoment", label: "Otro momento especial", control: "text", maxLength: 200 },
          { id: "godparents", label: "Padrinos", control: "text", maxLength: 200 },
          { id: "chamberlain", label: "Chambelán", control: "text", maxLength: 100 },
          { id: "court", label: "Damas", control: "text", maxLength: 300 },
          { id: "otherSpecialPeople", label: "Otras personas especiales", control: "text", maxLength: 300 },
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
