import type { ComponentDefinition } from "@/lib/editor/definitions";
import type { SectionId } from "./config";

/**
 * Editor-editable surface for editorial-calida-v1 (spec: component-definitions).
 *
 * Pure data (ADR-0002 rule 1): types only, no components or functions. Panels
 * mirror the template's renderOrder semantics: the `reserve` section renders
 * event date/time + countdown, so its panel spans those config paths — a
 * ComponentDefinition's fields may point at any config section; FieldDefinition
 * paths remain the single write target. This file DECLARES the previously
 * hidden surface: intro.story/guestLabel, photoShare.url/pending and the 8
 * editorial theme tokens. Labels "Fecha"/"Título"/"Hero" and the
 * "Georgia, serif" placeholder are the e2e compatibility contract.
 *
 * gallery is intentionally absent (no gallery section in this template's
 * renderOrder; PhotoShare displays config.gallery uploaded via Storage) —
 * covered by the completeness test's EXEMPTIONS.
 */
export const editorialCalidaV1Definitions: ComponentDefinition<SectionId>[] = [
  {
    sectionId: "hero",
    label: "Hero",
    tab: { id: "hero", label: "Hero" },
    panel: {
      kind: "fields",
      fields: [
        { path: "event.name", label: "Nombre", control: "text", nullable: false, placeholder: "Valentina XV", required: true },
        { path: "event.protagonists", label: "Protagonistas", control: "text", nullable: true, placeholder: "Valentina" },
        { path: "hero.title", label: "Título", control: "text", nullable: false, placeholder: "¡Estás invitado!", maxLength: 120, required: true },
        { path: "hero.subtitle", label: "Subtítulo", control: "text", nullable: true, placeholder: "Acompáñanos a celebrar", maxLength: 200 },
        { path: "hero.image", label: "Imagen (URL)", control: "image", nullable: true, placeholder: "https://.../hero.jpg" },
      ],
    },
  },
  {
    sectionId: "intro",
    label: "Bienvenida",
    tab: { id: "intro", label: "Intro" },
    panel: {
      kind: "fields",
      fields: [
        { path: "intro.story", label: "Historia", control: "textarea", nullable: true, maxLength: 500 },
        { path: "intro.guestLabel", label: "Saludo", control: "text", nullable: true, placeholder: "Para", maxLength: 100 },
        { path: "event.description", label: "Descripción", control: "textarea", nullable: true, placeholder: "Te esperamos para celebrar...", maxLength: 500 },
      ],
    },
  },
  {
    sectionId: "reserve",
    label: "Reserva la fecha",
    tab: { id: "reserve", label: "Reserva" },
    panel: {
      kind: "fields",
      fields: [
        { path: "event.date", label: "Fecha", control: "date", nullable: true },
        { path: "event.time", label: "Hora", control: "time", nullable: true },
        { path: "countdown.enabled", label: "Mostrar cuenta regresiva", control: "toggle", nullable: false },
        { path: "countdown.title", label: "Título countdown", control: "text", nullable: true, placeholder: "Faltan...", maxLength: 100 },
        { path: "countdown.targetDate", label: "Fecha objetivo (ISO)", control: "date", nullable: true, fallbackKey: "event.date" },
      ],
    },
  },
  {
    sectionId: "location",
    label: "Ubicación / Mapa",
    tab: { id: "location", label: "Ubicación" },
    panel: {
      kind: "fields",
      fields: [
        { path: "event.location", label: "Ubicación (texto)", control: "text", nullable: true, placeholder: "Salón Las Flores" },
        { path: "location.name", label: "Nombre del lugar", control: "text", nullable: true, placeholder: "Salón Las Flores", maxLength: 100 },
        { path: "location.address", label: "Dirección", control: "text", nullable: true, placeholder: "Av. Reforma 123", maxLength: 200 },
        { path: "location.mapsUrl", label: "URL de Maps", control: "text", nullable: true, placeholder: "https://maps.google.com/..." },
        { path: "location.description", label: "Descripción ubicación", control: "textarea", nullable: true, maxLength: 300 },
      ],
    },
  },
  {
    sectionId: "rsvp",
    label: "RSVP",
    tab: { id: "rsvp", label: "RSVP" },
    panel: {
      kind: "fields",
      fields: [
        { path: "rsvp.enabled", label: "Habilitar RSVP", control: "toggle", nullable: false },
        { path: "rsvp.text", label: "Texto RSVP", control: "textarea", nullable: true, placeholder: "Confirma tu asistencia...", maxLength: 300 },
        { path: "rsvp.whatsappNumber", label: "WhatsApp", control: "text", nullable: true, placeholder: "+52 55 1234 5678", maxLength: 20 },
        { path: "rsvp.deadline", label: "Fecha límite", control: "text", nullable: true },
      ],
    },
  },
  {
    sectionId: "photoShare",
    label: "Comparte tus fotos",
    tab: { id: "photoShare", label: "Fotos" },
    panel: {
      kind: "fields",
      fields: [
        { path: "photoShare.url", label: "Enlace de fotos", control: "text", nullable: true, placeholder: "https://..." },
        { path: "photoShare.pending", label: "Enlace pendiente", control: "toggle", nullable: true },
      ],
    },
  },
  {
    sectionId: "music",
    label: "Música",
    tab: { id: "music", label: "Música" },
    panel: {
      kind: "fields",
      fields: [
        // Root-scalar path (RootScalarPath "musicUrl") — written via updateRootValue.
        { path: "musicUrl", label: "URL de música", control: "text", nullable: true, placeholder: "https://.../track.mp3" },
      ],
    },
  },
  {
    sectionId: "theme",
    label: "Tema",
    tab: { id: "theme", label: "Tema" },
    panel: {
      kind: "fields",
      fields: [
        { path: "theme.primaryColor", label: "Color primario", control: "color", nullable: true, displayFallback: "#111827" },
        { path: "theme.secondaryColor", label: "Color secundario", control: "color", nullable: true, displayFallback: "#6b7280" },
        { path: "theme.fontFamily", label: "Fuente", control: "text", nullable: true, placeholder: "Georgia, serif" },
        { path: "theme.bgPrimary", label: "Fondo principal", control: "color", nullable: true, displayFallback: "#F7F5F0" },
        { path: "theme.bgSurface", label: "Fondo de superficie", control: "color", nullable: true, displayFallback: "#FFFFFF" },
        { path: "theme.textMain", label: "Texto principal", control: "color", nullable: true, displayFallback: "#3B2E2B" },
        { path: "theme.textMuted", label: "Texto secundario", control: "color", nullable: true, displayFallback: "#6E5A44" },
        { path: "theme.brandPrimary", label: "Color de marca", control: "color", nullable: true, displayFallback: "#4A5D36" },
        { path: "theme.accentGold", label: "Acento dorado", control: "color", nullable: true, displayFallback: "#D4AF37" },
        { path: "theme.accentBurgundy", label: "Acento borgoña", control: "color", nullable: true, displayFallback: "#6B1D2F" },
        { path: "theme.accentPink", label: "Acento rosa", control: "color", nullable: true, displayFallback: "#F8E2E2" },
        { path: "theme.fontSerif", label: "Fuente serif", control: "text", nullable: true, placeholder: "Playfair Display" },
        { path: "theme.fontSans", label: "Fuente sans", control: "text", nullable: true, placeholder: "DM Sans" },
        { path: "theme.fontScript", label: "Fuente script", control: "text", nullable: true, placeholder: "Parisienne" },
      ],
    },
  },
];
