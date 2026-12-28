import { completePhone } from "@/lib/forms/phone";
import type { RuntimeFacts } from "./runtimeFacts";
import type { InvitationRsvp } from "./types";

const MIN_WHATSAPP_PHONE_DIGITS = 7;
const MAX_WHATSAPP_PHONE_DIGITS = 15;

/**
 * Produces the only phone representation that may enter a public runtime
 * snapshot. We do not infer a country code: a missing or ambiguous number is
 * not executable and must remain omitted.
 */
export function normalizeWhatsAppPhone(value: string | null | undefined): string | null {
  if (typeof value !== "string" || !/^[+()\d\s-]+$/.test(value)) return null;
  const digits = value.replace(/\D/g, "");
  return digits.length >= MIN_WHATSAPP_PHONE_DIGITS && digits.length <= MAX_WHATSAPP_PHONE_DIGITS
    ? digits
    : null;
}

/** The message is server-owned; organizers never provide an executable URL or raw URL text. */
export function resolveWhatsAppRsvpPayload(input: {
  candidate: RuntimeFacts["rsvpCandidate"];
  eventName: string;
}): InvitationRsvp | null {
  if (input.candidate?.presence !== "present" || input.candidate.value.channel !== "whatsapp") return null;
  // A Colombian mobile saved without its country code would open a broken chat.
  const contact = input.candidate.value.contact;
  const phone = normalizeWhatsAppPhone(completePhone(contact) ?? contact);
  const eventName = input.eventName.trim();
  if (!phone || !eventName || eventName.length > 120 || /[<>]/.test(eventName)) return null;

  return {
    channel: "whatsapp",
    phone,
    message: `Quiero confirmar mi asistencia a ${eventName}.`,
    ...(input.candidate.value.deadline ? { deadline: input.candidate.value.deadline } : {}),
  };
}
