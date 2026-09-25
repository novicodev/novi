import { sanitizeGuest } from "@/invitations/shared/utils/guest";
import { normalizeWhatsAppPhone } from "@/invitations/runtime/whatsappRsvp";

export function buildWhatsAppRsvpUrl({
  phone,
  message,
  guestName,
}: {
  phone: string | null | undefined;
  message: string;
  guestName?: string | null;
}): string | null {
  const digits = normalizeWhatsAppPhone(phone);
  if (!digits || !message.trim() || /[<>]/.test(message)) return null;
  const guest = sanitizeGuest(guestName);
  const introduction = guest ? `Hola, soy ${guest}.` : "Hola, soy [Tu nombre].";
  return `https://wa.me/${digits}?text=${encodeURIComponent(`${introduction} ${message.trim()}`)}`;
}
