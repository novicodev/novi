import { firstCommunionDefinition } from "./firstCommunion";
import {
  AlignLeftIcon,
  CircleHelpIcon,
  CircleOffIcon,
  GiftIcon,
  LinkIcon,
  MailIcon,
  PenLineIcon,
  SparklesIcon,
} from "lucide-react";
import type { BranchPredicate, EventFormDefinition, FormField, FormFieldOption, FormSection, NavigationGraph } from "./types";
import { STORY_FIGURE_LIMIT, STORY_FIGURES, STORY_PHRASE_LENGTH, storyPhraseId } from "./storyFigures";
import { FormalAttirePictogram, FreeAttirePictogram, SemiFormalAttirePictogram, SmartCasualAttirePictogram } from "./dress-code-pictograms";

export const GIFT_VISUAL_OPTIONS: FormFieldOption[] = [
  {
    value: "cash_envelopes",
    label: "Lluvia de sobres",
    description: "Los invitados pueden obsequiar dinero en sobres.",
    icon: MailIcon,
  },
  {
    value: "other",
    label: "Regalos",
    description: "Los invitados podrán llevar un regalo.",
    icon: GiftIcon,
  },
  {
    value: "none",
    label: "No mencionar regalos",
    description: "Preferimos no mencionar regalos en la invitación.",
    icon: CircleOffIcon,
  },
  {
    value: "undecided",
    label: "Aún no está definido",
    description: "Podremos decidirlo más adelante con el equipo de Novi.",
    icon: CircleHelpIcon,
  },
];

export const DRESS_CODE_VISUAL_OPTIONS: FormFieldOption[] = [
  {
    value: "formal",
    label: "Formal",
    description: "Vestido largo · Traje",
    icon: FormalAttirePictogram,
    illustration: true,
  },
  {
    value: "semi_formal",
    label: "Semiformal",
    description: "Elegante y flexible",
    icon: SemiFormalAttirePictogram,
    illustration: true,
  },
  {
    value: "smart_casual",
    label: "Casual elegante",
    description: "Arreglado y cómodo",
    icon: SmartCasualAttirePictogram,
    illustration: true,
  },
  {
    value: "unspecified",
    label: "Libre / sin código",
    description: "A elección de cada invitado",
    icon: FreeAttirePictogram,
    illustration: true,
  },
];

/** Couples often share a shop list: its link replaces the free description. */
const WEDDING_GIFT_OPTIONS: FormFieldOption[] = [
  GIFT_VISUAL_OPTIONS[0],
  {
    value: "external_registry",
    label: "Lista de regalos",
    description: "Comparten el enlace de su lista en una tienda.",
    icon: LinkIcon,
  },
  ...GIFT_VISUAL_OPTIONS.slice(1),
];

const YES_NO_OPTIONS: FormFieldOption[] = [{ label: "No", value: "no" }, { label: "Sí", value: "yes" }];

const RESERVED_COLOR_OPTIONS: FormFieldOption[] = [
  { label: "Blanco", value: "white", swatchClassName: "bg-white" },
  { label: "Dorado", value: "gold", swatchClassName: "bg-amber-300" },
  { label: "Rosa", value: "pink", swatchClassName: "bg-pink-300" },
  { label: "Negro", value: "black", swatchClassName: "bg-zinc-900" },
  { label: "Rojo", value: "red", swatchClassName: "bg-red-500" },
  { label: "Azul", value: "blue", swatchClassName: "bg-sky-500" },
];

const WITH_CEREMONY: BranchPredicate = { in: { field: "ceremonyType", values: ["religious", "civil"] } };
const WITH_RESERVED_COLORS: BranchPredicate = { equals: { field: "hasReservedColors", value: "yes" } };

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

/** XV v2 keeps six client milestones: three factual screens, brief, files, review. */
const xvNavigationGraph: NavigationGraph = {
  version: 2,
  start: "xv-essentials",
  review: "review",
  nodes: [
    { id: "xv-essentials", sectionId: "xv-essentials" },
    { id: "xv-celebration", sectionId: "xv-celebration" },
    { id: "xv-content", sectionId: "xv-content" },
    { id: "review", sectionId: "revisar", terminal: "revisar" },
  ],
  edges: [
    { from: "xv-essentials", to: "xv-celebration", priority: 1 },
    { from: "xv-celebration", to: "xv-content", priority: 1 },
    { from: "xv-content", to: "review", priority: 1 },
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
          help: "Elige la fecha del evento.",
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
  "first-communion": firstCommunionDefinition,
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
          { id: "time", label: "Hora de la recepción", control: "time", mapsTo: "event.time" },
        ],
      },
      {
        // The base place (time, location, address) is the reception, so older
        // weddings keep their answers; the ceremony has its own fields.
        id: "event-logistics",
        label: "Lugar y asistentes",
        fields: [
          { id: "ceremonyType", label: "¿Cómo será la ceremonia?", control: "segmented", options: [{ label: "Religiosa", value: "religious" }, { label: "Civil", value: "civil" }, { label: "Solo habrá recepción", value: "none" }] },
          { id: "ceremonyVenue", label: "Lugar de la ceremonia", control: "text", maxLength: 200, visibleWhen: WITH_CEREMONY },
          { id: "ceremonyAddress", label: "Dirección de la ceremonia", control: "text", maxLength: 200, visibleWhen: WITH_CEREMONY },
          { id: "ceremonyTime", label: "Hora de la ceremonia", control: "time", visibleWhen: WITH_CEREMONY },
          { id: "ceremonyMapsUrl", label: "Enlace de Maps de la ceremonia", control: "text", maxLength: 500, visibleWhen: WITH_CEREMONY },
          { id: "location", label: "Lugar de la recepción", control: "text", maxLength: 200, mapsTo: "event.location" },
          { id: "address", label: "Dirección de la recepción", control: "text", maxLength: 200, mapsTo: "location.address" },
          { id: "mapsUrl", label: "Enlace de Maps de la recepción", control: "text", maxLength: 500, mapsTo: "location.mapsUrl" },
        ],
      },
      {
        id: "content-story",
        label: "Tu historia",
        fields: [
          { id: "hosts", label: "Padres o quienes invitan", control: "text", maxLength: 200, capability: "hosts" },
          { id: "coupleStory", label: "Su historia", control: "textarea", maxLength: 500 },
          { id: "storyFigures", label: "¿Qué figuras cuentan su historia?", control: "picture-choice", maxLength: 200, maxChoices: STORY_FIGURE_LIMIT, options: STORY_FIGURES.map(({ id, label }) => ({ value: id, label, picture: `/invitation-releases/azahar/v1/formulario/${id}.webp` })) },
          ...STORY_FIGURES.map(({ id, about, example }): FormField => ({
            id: storyPhraseId(id), label: `Una frase sobre ${about}`, placeholder: `Ej.: ${example}`, control: "text", maxLength: STORY_PHRASE_LENGTH,
            visibleWhen: { includes: { field: "storyFigures", value: id } },
          })),
          { id: "musicInfo", label: "Canción, artista o enlace", control: "text", maxLength: 500, capability: "music" },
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
        id: "content-details",
        label: "Últimos detalles",
        fields: [
          { id: "dressCodeNotes", label: "Otra indicación de vestuario", control: "text", maxLength: 200, capability: "dress_code" },
          { id: "hasReservedColors", label: "¿Hay colores reservados para la pareja o la familia?", control: "segmented", options: YES_NO_OPTIONS },
          { id: "reservedColors", label: "¿Qué colores deben evitar los invitados?", control: "color-choice", maxLength: 200, options: RESERVED_COLOR_OPTIONS, visibleWhen: WITH_RESERVED_COLORS },
          { id: "reservedColorsOther", label: "Otro color", control: "text", maxLength: 120, visibleWhen: WITH_RESERVED_COLORS },
          { id: "children", label: "¿Los niños están invitados?", control: "segmented", options: [{ label: "Sí", value: "welcome" }, { label: "Solo adultos", value: "adults_only" }, { label: "No mencionarlo", value: "unspecified" }] },
          { id: "gifts", label: "¿Qué quieren contar sobre los regalos?", control: "visual-choice", options: WEDDING_GIFT_OPTIONS, allowLegacyValue: true, maxLength: 500, capability: "gifts" },
          { id: "giftRegistryUrl", label: "Enlace de la lista de regalos", control: "text", maxLength: 500, capability: "gifts", visibleWhen: { equals: { field: "gifts", value: "external_registry" } } },
          { id: "giftDetails", label: "Detalles sobre los regalos", control: "text", maxLength: 500, capability: "gifts", visibleWhen: { in: { field: "gifts", values: ["cash_envelopes", "external_registry", "other"] } } },
          { id: "rsvpPhone", label: "WhatsApp para recibir confirmaciones", control: "text", maxLength: 100, capability: "whatsappRsvp", mapsTo: "rsvp.whatsappNumber" },
          { id: "rsvpDeadline", label: "Fecha límite de confirmación", control: "date", mapsTo: "rsvp.deadline" },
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
          { id: "xvDisplayName", label: "Nombre como debe aparecer en la invitación", control: "text", required: true, maxLength: 100, mapsTo: "event.protagonists", placeholder: "Ej.: Valentina" },
          { id: "xvDate", label: "Fecha de los XV", control: "date", mapsTo: "event.date", help: "Si aún no está confirmada, puedes dejarla pendiente." },
          { id: "xvHosts", label: "Nombres de quienes invitan", control: "text", maxLength: 200, placeholder: "Ej.: Marta y Juan", help: "Opcional. Solo si quieres que aparezcan en la invitación." },
        ],
      },
      {
        id: "xv-celebration",
        label: "La celebración",
        groups: [
          { title: "Ceremonia religiosa", fieldIds: ["ceremonyVenue", "ceremonyAddress", "ceremonyTime", "ceremonyMapsUrl"] },
          { title: "Recepción", fieldIds: ["receptionVenue", "receptionAddress", "receptionTime", "receptionMapsUrl"] },
          { title: "Transporte organizado", description: "El punto de encuentro y la salida son distintos del lugar de la celebración.", fieldIds: ["hasOrganizedTransport", "transportMeetingPoint", "transportAddress", "transportMapsUrl", "transportDepartureDate", "transportDepartureTime", "transportInstructions"] },
        ],
        fields: [
          { id: "hasReligiousCeremony", label: "¿Habrá ceremonia religiosa?", control: "segmented", required: true, allowLegacyValue: true, options: YES_NO_OPTIONS },
          { id: "ceremonyVenue", label: "Lugar de la ceremonia", control: "text", maxLength: 200, visibleWhen: { equals: { field: "hasReligiousCeremony", value: "yes" } } },
          { id: "ceremonyAddress", label: "Dirección de la ceremonia", control: "text", maxLength: 200, visibleWhen: { equals: { field: "hasReligiousCeremony", value: "yes" } } },
          { id: "ceremonyTime", label: "Hora de la ceremonia", control: "time", visibleWhen: { equals: { field: "hasReligiousCeremony", value: "yes" } } },
          { id: "ceremonyMapsUrl", label: "Enlace de Maps de la ceremonia", control: "text", maxLength: 500, placeholder: "Pega aquí el enlace del lugar", visibleWhen: { equals: { field: "hasReligiousCeremony", value: "yes" } } },
          { id: "receptionVenue", label: "Lugar de la recepción", control: "text", maxLength: 200, mapsTo: "event.location" },
          { id: "receptionAddress", label: "Dirección de la recepción", control: "text", maxLength: 200, mapsTo: "location.address" },
          { id: "receptionTime", label: "Hora de la recepción", control: "time", mapsTo: "event.time" },

          { id: "hasOrganizedTransport", label: "¿Habrá transporte organizado?", control: "segmented", options: YES_NO_OPTIONS },
          { id: "transportMeetingPoint", label: "Nombre del punto de encuentro", control: "text", required: true, maxLength: 200, visibleWhen: { equals: { field: "hasOrganizedTransport", value: "yes" } } },
          { id: "transportAddress", label: "Dirección del punto de encuentro (opcional)", control: "text", maxLength: 300, visibleWhen: { equals: { field: "hasOrganizedTransport", value: "yes" } } },
          { id: "transportMapsUrl", label: "Google Maps del punto de encuentro", control: "text", required: true, maxLength: 500, visibleWhen: { equals: { field: "hasOrganizedTransport", value: "yes" } } },
          { id: "transportDepartureDate", label: "Fecha de salida del transporte", control: "date", required: true, visibleWhen: { equals: { field: "hasOrganizedTransport", value: "yes" } } },
          { id: "transportDepartureTime", label: "Hora de salida del transporte", control: "time", required: true, visibleWhen: { equals: { field: "hasOrganizedTransport", value: "yes" } } },
          { id: "transportInstructions", label: "Instrucciones del transporte (opcional)", control: "textarea", maxLength: 500, visibleWhen: { equals: { field: "hasOrganizedTransport", value: "yes" } } },
          { id: "receptionMapsUrl", label: "Enlace de Maps de la recepción", control: "text", maxLength: 500, mapsTo: "location.mapsUrl", placeholder: "Pega aquí el enlace del lugar" },
        ],
      },
      {
        id: "xv-content",
        label: "El contenido de tu invitación",
        fields: [
          { id: "xvTextMode", label: "¿Cómo quieres preparar el mensaje de tu invitación?", help: "Nos referimos al texto principal que acompañará la invitación. Los datos del evento los añadiremos automáticamente.", control: "visual-choice", options: [{ label: "Quiero que Novi lo escriba por mí", value: "novi_proposes", description: "Creamos una propuesta a partir de la información de tu evento.", icon: SparklesIcon }, { label: "Ya tengo el texto listo", value: "have_text", description: "Pégalo aquí y lo usaremos en tu invitación.", icon: AlignLeftIcon }, { label: "Tengo una idea o un borrador", value: "refine_idea", description: "Cuéntanos qué quieres transmitir y te ayudamos a convertirlo en el texto final.", icon: PenLineIcon }] },
          { id: "xvWelcome", label: "Pega aquí el texto de tu invitación", control: "textarea", maxLength: 500, mapsTo: "hero.subtitle", visibleWhen: { equals: { field: "xvTextMode", value: "have_text" } } },
          { id: "xvTextAdjustment", label: "¿Cómo quieres que tratemos el texto?", control: "segmented", options: [{ label: "Usarlo tal como está", value: "exact" }, { label: "Novi puede hacer pequeños ajustes de redacción", value: "novi_adjusts" }], visibleWhen: { equals: { field: "xvTextMode", value: "have_text" } } },
          { id: "xvDedication", label: "Cuéntanos tu idea o lo que quieres transmitir", control: "textarea", maxLength: 500, mapsTo: "intro.story", visibleWhen: { equals: { field: "xvTextMode", value: "refine_idea" } } },
          { id: "xvGuestInfo", label: "¿Hay alguna frase, persona o mensaje que quieras incluir?", control: "textarea", maxLength: 500, mapsTo: "event.description", visibleWhen: { equals: { field: "xvTextMode", value: "novi_proposes" } } },
          { id: "xvDressCode", label: "Código de vestimenta", help: "¿Cómo quieres que se vistan tus invitados?", control: "visual-choice", options: DRESS_CODE_VISUAL_OPTIONS, allowLegacyValue: true, maxLength: 200, capability: "dress_code" },
          { id: "xvDressCodeNotes", label: "¿Quieres agregar alguna indicación sobre la vestimenta?", control: "text", maxLength: 200, placeholder: "Ej.: Mujeres vestido largo, hombres con corbata", capability: "dress_code" },
          { id: "xvHasReservedColors", label: "¿Hay colores reservados para la quinceañera o la familia?", control: "segmented", options: YES_NO_OPTIONS },
          { id: "xvReservedColors", label: "¿Qué colores deberían evitar los invitados?", control: "color-choice", maxLength: 200, visibleWhen: { equals: { field: "xvHasReservedColors", value: "yes" } }, options: RESERVED_COLOR_OPTIONS },
          { id: "xvReservedColorsOther", label: "Otro color", control: "text", maxLength: 120, placeholder: "Ej.: lila", visibleWhen: { equals: { field: "xvHasReservedColors", value: "yes" } } },
          { id: "xvRsvpPhone", label: "WhatsApp para recibir confirmaciones", control: "text", required: true, maxLength: 100, capability: "whatsappRsvp", placeholder: "Ej.: +57 300 123 4567" },
          { id: "xvRsvpDeadline", label: "Fecha límite de confirmación", control: "date", help: "Es informativa; las respuestas podrán actualizarse después." },
          { id: "xvGifts", label: "¿Qué quieres contar sobre los regalos?", control: "visual-choice", options: GIFT_VISUAL_OPTIONS, allowLegacyValue: true, maxLength: 500, capability: "gifts" },
          { id: "xvGiftDetails", label: "Detalles sobre los regalos", control: "text", maxLength: 500, placeholder: "Lluvia de sobres o una indicación sobre los regalos", visibleWhen: { in: { field: "xvGifts", values: ["cash_envelopes", "other"] } } },
          { id: "xvGuestInstructions", label: "¿Hay alguna indicación importante para tus invitados?", control: "textarea", maxLength: 500, help: "Por ejemplo: restricciones, número de pases, solo adultos o recomendaciones." },
          { id: "xvWantsMusic", label: "¿Quieres música en tu invitación?", control: "toggle", capability: "music" },
          { id: "xvMusicInfo", label: "Canción, artista o enlace", control: "text", maxLength: 500, capability: "music", visibleWhen: { equals: { field: "xvWantsMusic", value: true } } },
          { id: "xvSpecialNotes", label: "¿Hay algún detalle especial que debamos tener en cuenta?", control: "textarea", maxLength: 500, help: "Puedes contarnos cualquier indicación que no haya aparecido arriba." },
        ],
      },
      {
        // Kept outside graph v2 so the super-set schema can read old rows.
        // Compatibility migration removes or promotes these keys before route
        // validation; they are never rendered again.
        id: "xv-legacy",
        label: "XV legacy",
        fields: [
          { id: "xvFullName", label: "Nombre completo", control: "text", maxLength: 100 },
          { id: "parentNames", label: "Nombres de los padres", control: "text", maxLength: 200 },
          { id: "showParents", label: "Mostrar padres", control: "toggle" },
          { id: "xvGuestCount", label: "Cantidad de invitados", control: "text", maxLength: 5 },
          { id: "xvWelcome", label: "Bienvenida", control: "textarea", maxLength: 500 },
          { id: "xvDedication", label: "Dedicatoria", control: "textarea", maxLength: 500 },
          { id: "xvCopyMode", label: "Modo de texto anterior", control: "text", maxLength: 40 },
          { id: "xvSourceText", label: "Texto anterior", control: "textarea", maxLength: 2000 },
          { id: "xvRsvpContact", label: "Contacto RSVP anterior", control: "text", maxLength: 100 },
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
  if (eventType === "first-communion") return mergeFormDefinitions(firstCommunionDefinition);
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
