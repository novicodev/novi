/**
 * "NOVI" masthead (public-landing R5): spaced uppercase Instrument Sans,
 * weight 700, ~0.42em tracking with a compensating negative margin so the
 * trailing letter-space doesn't off-center the mark. Text-only — no icon.
 * Server Component: zero "use client" (R6).
 */
export function Wordmark() {
  return (
    <span className="text-base font-bold tracking-[0.42em] uppercase mr-[-0.42em]">
      NOVI
    </span>
  );
}
