import { resolveCommercialAccess } from "@/lib/commercial/entitlements";

export function normalizeCapabilities(capabilities: readonly string[]): string[] {
  return resolveCommercialAccess({ packageCapabilities: capabilities }).onboardingCapabilities;
}

/** XV has one RSVP channel. Legacy `rsvp` falls back to WhatsApp only when no explicit channel exists. */
export function resolveXvRsvpMode(capabilities: readonly string[]): "whatsapp" | "novi" | null {
  const resolved = resolveCommercialAccess({ packageCapabilities: capabilities });
  const entitlements = new Set(resolved.entitlements);
  if (entitlements.has("whatsappRsvp")) return "whatsapp";
  if (entitlements.has("noviRsvp")) return "novi";
  const normalized = new Set(resolved.onboardingCapabilities);
  return normalized.has("rsvp") ? "whatsapp" : null;
}

export function hasCapability(capabilities: readonly string[], capability: string): boolean {
  return normalizeCapabilities(capabilities).includes(capability);
}
