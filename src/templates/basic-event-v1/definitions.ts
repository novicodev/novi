import type { ComponentDefinition } from "@/lib/editor/definitions";
import type { SectionId } from "./config";

/**
 * Editor-editable surface for basic-event-v1 (spec: component-definitions).
 *
 * Pure data (ADR-0002 rule 1): types only, no components or functions. Field
 * order inside each panel mirrors the hand-written editor it replaces (PR-2),
 * and the tab.id first-appearance order preserves Información/Hero/Galería/
 * RSVP/Tema exactly. Spanish labels are the e2e compatibility contract —
 * do not reword ("Fecha", "Título", tab "Hero", "Georgia, serif").
 *
 * Declared non-editable leaves live in the completeness test's EXEMPTIONS
 * (gallery bespoke panel, footer, musicUrl, event.slug, event.type and the
 * 8 editorial theme tokens — the basic renderer consumes none of them).
 */
export const basicEventV1Definitions: ComponentDefinition<SectionId>[] = [
  {
    sectionId: "eventInfo",
    label: "Información del evento",
    tab: { id: "informacion", label: "Información" },
    panel: {
      kind: "fields",
      fields: [
        { path: "event.name", label: "Nombre", control: "text", nullable: false, placeholder: "Valentina XV", required: true },
        { path: "event.protagonists", label: "Protagonistas", control: "text", nullable: true, placeholder: "Valentina" },
        { path: "event.date", label: "Fecha", control: "date", nullable: true },
        { path: "event.time", label: "Hora", control: "time", nullable: true },
        { path: "event.location", label: "Ubicación (texto)", control: "text", nullable: true, placeholder: "Salón Las Flores" },
        { path: "event.description", label: "Descripción", control: "textarea", nullable: true, placeholder: "Te esperamos para celebrar...", maxLength: 500 },
      ],
    },
  },
  {
    sectionId: "countdown",
    label: "Countdown",
    tab: { id: "informacion", label: "Información" },
    panel: {
      kind: "fields",
      fields: [
        { path: "countdown.enabled", label: "Mostrar cuenta regresiva", control: "toggle", nullable: false },
        { path: "countdown.title", label: "Título countdown", control: "text", nullable: true, placeholder: "Faltan...", maxLength: 100 },
        { path: "countdown.targetDate", label: "Fecha objetivo (ISO)", control: "date", nullable: true, fallbackKey: "event.date" },
      ],
    },
  },
  {
    sectionId: "location",
    label: "Ubicación / Mapa",
    tab: { id: "informacion", label: "Información" },
    panel: {
      kind: "fields",
      fields: [
        { path: "location.name", label: "Nombre del lugar", control: "text", nullable: true, placeholder: "Salón Las Flores", maxLength: 100 },
        { path: "location.address", label: "Dirección", control: "text", nullable: true, placeholder: "Av. Reforma 123", maxLength: 200 },
        { path: "location.mapsUrl", label: "URL de Maps", control: "text", nullable: true, placeholder: "https://maps.google.com/..." },
        { path: "location.description", label: "Descripción ubicación", control: "textarea", nullable: true, maxLength: 300 },
      ],
    },
  },
  {
    sectionId: "hero",
    label: "Hero",
    tab: { id: "hero", label: "Hero" },
    panel: {
      kind: "fields",
      fields: [
        { path: "hero.title", label: "Título", control: "text", nullable: false, placeholder: "¡Estás invitado!", maxLength: 120, required: true },
        { path: "hero.subtitle", label: "Subtítulo", control: "text", nullable: true, placeholder: "Acompáñanos a celebrar", maxLength: 200 },
        { path: "hero.image", label: "Imagen (URL)", control: "image", nullable: true, placeholder: "https://.../hero.jpg", help: "Pega una URL o sube via Galería (Storage path se resuelve automáticamente)." },
      ],
    },
  },
  {
    sectionId: "gallery",
    label: "Galería",
    tab: { id: "gallery", label: "Galería" },
    panel: { kind: "bespoke", bespokeId: "gallery" },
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
    sectionId: "theme",
    label: "Tema",
    tab: { id: "theme", label: "Tema" },
    panel: {
      kind: "fields",
      fields: [
        { path: "theme.primaryColor", label: "Color primario", control: "color", nullable: true, displayFallback: "#111827" },
        { path: "theme.secondaryColor", label: "Color secundario", control: "color", nullable: true, displayFallback: "#6b7280" },
        { path: "theme.fontFamily", label: "Fuente", control: "text", nullable: true, placeholder: "Georgia, serif" },
        { path: "theme.fontSerif", label: "Fuente serif", control: "text", nullable: true, placeholder: "Playfair Display" },
        { path: "theme.fontSans", label: "Fuente sans", control: "text", nullable: true, placeholder: "DM Sans" },
        { path: "theme.fontScript", label: "Fuente script", control: "text", nullable: true, placeholder: "Great Vibes" },
      ],
    },
  },
];
