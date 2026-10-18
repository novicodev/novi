"use client";

import { useSearchParams } from "next/navigation";
import { buildWhatsAppUrl } from "./whatsapp";
import { resolveGuestDisplay } from "@/invitations/kit/guest/sanitize";

type Props = {
  number: string | null | undefined;
  message?: string | null;
  fallbackText?: string | null;
  className?: string;
  children?: React.ReactNode;
  /** data attribute for e2e */
  dataWhatsAppNumber?: string;
  /** Server-injected identity from `?invitacion=` (RSC carve-out); wins over `?guest=`. */
  identityName?: string | null;
};

/**
 * Shared WhatsApp RSVP — behavior only (wa.me builder + guest injection).
 * Reads ?guest= via useSearchParams, sanitizes 80ch, rewrites wa.me href in Client.
 * identityName (server-resolved token identity) takes precedence; ?guest=
 * remains the reactive fallback source.
 * Returns fallback when number is missing.
 * Design (button-light etc.) is injected by template via className/children.
 */
export function WhatsAppRSVP({
  number,
  message,
  fallbackText,
  className,
  children,
  dataWhatsAppNumber,
  identityName,
}: Props) {
  const searchParams = useSearchParams();
  const guest = resolveGuestDisplay(identityName, searchParams.get("guest"));

  const href = buildWhatsAppUrl(number, message ?? null, guest);

  if (!href) {
    return (
      <p
        data-whatsapp-fallback
        className={
          className ??
          "text-center font-sans text-sm text-[var(--text-muted)]"
        }
      >
        {fallbackText?.trim() || "Confirma tu asistencia — contacto no disponible."}
      </p>
    );
  }

  const digits = (number ?? "").replace(/\D/g, "").trim();

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-whatsapp-number={dataWhatsAppNumber ?? digits}
      data-whatsapp-message={message ?? undefined}
      className={
        className ??
        "inline-flex items-center justify-center rounded-full bg-[var(--brand)] px-8 py-3 font-sans text-sm font-medium tracking-wide text-white shadow-sm transition-colors hover:bg-[var(--brand)]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
      }
    >
      {children ?? "Confirmar por WhatsApp"}
    </a>
  );
}
