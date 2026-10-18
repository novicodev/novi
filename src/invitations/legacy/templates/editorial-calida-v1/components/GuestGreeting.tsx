"use client";

import { useSearchParams } from "next/navigation";
import { resolveGuestDisplay } from "@/invitations/kit/guest/sanitize";

type Props = {
  label?: string | null;
  className?: string;
  fallback?: string | null;
  /** Server-injected identity from `?invitacion=` (RSC carve-out); wins over `?guest=`. */
  identityName?: string | null;
};

/**
 * Client island: reads ?guest= from URL, sanitizes 80ch trim,
 * renders "Para {guest}" or fallback. Null render if no guest and no fallback.
 * identityName (server-resolved token identity) takes precedence; ?guest=
 * remains the reactive fallback source.
 */
export function GuestGreeting({ label, className, fallback, identityName }: Props) {
  const searchParams = useSearchParams();
  const guest = resolveGuestDisplay(identityName, searchParams.get("guest"));

  if (!guest) {
    if (fallback) {
      return <p className={className}>{fallback}</p>;
    }
    return null;
  }

  const prefix = label?.trim() || "Para";

  return (
    <p
      aria-live="polite"
      className={
        className ??
        "font-serif text-lg italic leading-relaxed text-[var(--text-main)]"
      }
    >
      {prefix} <span className="font-semibold not-italic">{guest}</span>
    </p>
  );
}
