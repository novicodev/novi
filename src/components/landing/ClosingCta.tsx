import Link from "next/link";

/**
 * Closing CTA (public-landing R5 "Closing CTA targets admin events").
 * Monochrome ink pill navigating to `/admin/events` plus a closing line.
 * Label copy confirmed at apply: "Crear mi invitación".
 * Server Component: zero "use client" (R6).
 */
export function ClosingCta() {
  return (
    <section
      data-reveal
      aria-label="Crear mi invitación"
      className="py-20 md:py-28 text-center"
    >
      <p className="text-sm uppercase tracking-[0.28em] text-[var(--muted-warm)]">
        05 · Cada evento empieza diferente
      </p>

      <h2 className="mt-6 text-3xl font-medium tracking-tight md:text-5xl">
        Tu evento merece{" "}
        <em className="font-normal italic [font-family:var(--font-instrument-serif)]">
          algo especial
        </em>
        .
      </h2>

      <div className="mt-10">
        <Link
          href="/admin/events"
          className="inline-block rounded-full bg-[var(--ink)] px-8 py-3 text-sm font-semibold uppercase tracking-[0.22em] text-[var(--ivory)] transition-opacity hover:opacity-80"
        >
          Crear mi invitación
        </Link>
      </div>

      <p className="mt-8 text-xs text-[var(--muted-warm)]">
        La marca permanece, los eventos cambian.
      </p>
    </section>
  );
}
