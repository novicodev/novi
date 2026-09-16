import { CAPABILITY_IDS } from "./types";

const known = new Set<string>(CAPABILITY_IDS);

export function normalizeCapabilities(capabilities: readonly string[]): string[] {
  return [...new Set(capabilities.filter((capability) => known.has(capability)))];
}

/** XV has one RSVP channel. Legacy `rsvp` falls back to WhatsApp only when no explicit channel exists. */
export function resolveXvRsvpMode(capabilities: readonly string[]): "whatsapp" | "novi" | null {
  const normalized = new Set(normalizeCapabilities(capabilities));
  if (normalized.has("whatsappRsvp") && normalized.has("noviRsvp")) return null;
  if (normalized.has("whatsappRsvp")) return "whatsapp";
  if (normalized.has("noviRsvp")) return "novi";
  return normalized.has("rsvp") ? "whatsapp" : null;
}

export function hasCapability(capabilities: readonly string[], capability: string): boolean {
  return normalizeCapabilities(capabilities).includes(capability);
}
