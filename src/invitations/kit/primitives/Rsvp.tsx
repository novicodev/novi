"use client";

import { useSearchParams } from "next/navigation";
import { buildWhatsAppRsvpUrl } from "@/invitations/kit/rsvp/whatsapp";
import { sanitizeGuest } from "@/invitations/shared/utils/guest";

type RsvpProps = {
  phone: string | null | undefined;
  message: string;
  guestName?: string | null;
  label?: string;
  unavailableText?: string;
  className?: string;
};

/** WhatsApp RSVP action; contact absence remains an explicit readable state. */
export function Rsvp({ phone, message, guestName, label = "Confirmar asistencia", unavailableText = "La confirmación no está disponible.", className }: RsvpProps) {
  const queryGuest = useSearchParams().get("guest");
  const href = buildWhatsAppRsvpUrl({ phone, message, guestName: sanitizeGuest(guestName) ?? sanitizeGuest(queryGuest) });
  if (!href) return <p className={className}>{unavailableText}</p>;
  return <a className={className} href={href} target="_blank" rel="noopener noreferrer">{label}</a>;
}
