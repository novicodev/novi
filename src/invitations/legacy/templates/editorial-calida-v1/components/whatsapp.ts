import { sanitizeGuest } from "@/invitations/kit/guest/sanitize";

/**
 * Build a wa.me URL with optional guest injection.
 * Returns null if number is empty/null so callers can show fallback.
 * Pure — no DOM.
 */
export function buildWhatsAppUrl(
  number: string | null | undefined,
  message: string | null | undefined,
  guest: string | null | undefined
): string | null {
  const digits = (number ?? "").replace(/\D/g, "").trim();
  if (!digits) return null;

  const safeGuest = sanitizeGuest(guest);
  const baseMessage = (message ?? "").trim();
  const parts = [baseMessage, safeGuest].filter(Boolean) as string[];
  const text = parts.join(" ");

  const encoded = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${digits}${encoded}`;
}
