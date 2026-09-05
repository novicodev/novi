"use client";

import type { InvitationRsvp } from "@/invitations/runtime/types";
import { useInvitationGuest } from "@/invitations/kit/guest/GuestProvider";
import { buildWhatsAppRsvpUrl } from "@/invitations/kit/rsvp/whatsapp";

export function CatalinaRsvp({ rsvp }: { rsvp: InvitationRsvp }) {
  const guest = useInvitationGuest();
  const href = buildWhatsAppRsvpUrl({
    phone: rsvp.phone,
    message: rsvp.message,
    guestName: guest?.name,
  });

  return (
    <>
      {guest ? (
        <p className="guest-greeting" aria-live="polite">
          Hola, {guest.name}. Será un honor contar contigo.
        </p>
      ) : (
        <p className="guest-greeting guest-greeting-generic">
          Será un honor contar contigo.
        </p>
      )}
      {href ? (
        <div className="actions">
          <a className="button button-light" href={href} target="_blank" rel="noreferrer">
            Confirmar por WhatsApp ↗
          </a>
          <p className="phone">WhatsApp: {rsvp.phone.replace(/^57/, "")}</p>
        </div>
      ) : null}
    </>
  );
}
