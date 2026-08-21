"use client";

import { useSearchParams } from "next/navigation";
import { sanitizeGuest } from "../utils/guest";

type Props = {
  label?: string | null;
  className?: string;
  fallback?: string | null;
};

/**
 * Client island: reads ?guest= from URL, sanitizes 80ch trim,
 * renders "Para {guest}" or fallback. Null render if no guest and no fallback.
 */
export function GuestGreeting({ label, className, fallback }: Props) {
  const searchParams = useSearchParams();
  const raw = searchParams.get("guest");
  const guest = sanitizeGuest(raw);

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
