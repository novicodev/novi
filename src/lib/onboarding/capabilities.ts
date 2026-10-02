import { CAPABILITY_IDS } from "./types";

const known = new Set<string>(CAPABILITY_IDS);

/** Filters already resolved access. This helper never awards entitlements. */
export function normalizeCapabilities(capabilities: readonly string[]): string[] {
  const normalized = new Set(capabilities.filter((capability) => known.has(capability)));
  if (normalized.has("whatsappRsvp") && normalized.has("noviRsvp")) {
    ["whatsappRsvp", "noviRsvp", "rsvp", "guestManagement"].forEach((id) => normalized.delete(id));
  }
  return [...normalized];
}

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
