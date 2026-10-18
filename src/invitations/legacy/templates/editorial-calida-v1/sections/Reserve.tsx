import { Suspense } from "react";
import type { InvitationConfig } from "@/lib/validation/invitation";
import { Countdown } from "@/invitations/legacy/templates/editorial-calida-v1/components/Countdown";

type Props = {
  event: InvitationConfig["event"];
  countdown: InvitationConfig["countdown"];
};

export function Reserve({ event, countdown }: Props) {
  const time = event.time?.trim() || null;
  const date = event.date?.trim() || null;
  const targetDate = countdown.targetDate ?? date ?? null;
  const enabled = countdown.enabled !== false && !!targetDate;

  if (!time && !enabled) return null;

  return (
    <section
      data-reveal
      aria-label="Reserva la fecha"
      className="border-y border-[var(--accent-gold)]/20 bg-[var(--bg-surface)] px-6 py-10 sm:px-8 sm:py-14"
    >
      <div className="mx-auto max-w-5xl">
        {/* Title */}
        <p className="text-center font-sans text-[11px] uppercase tracking-[0.24em] text-[var(--text-muted)]">
          Reserva la fecha
        </p>

        {/* Giant time + countdown inline grid 1.05fr 1px .95fr */}
        <div className="mt-6 grid grid-cols-1 gap-8 sm:mt-8 sm:grid-cols-[1.05fr_1px_0.95fr] sm:items-center sm:gap-0">
          {/* Hora gigante */}
          {time ? (
            <div className="flex flex-col items-center justify-center text-center sm:pr-8">
              <time
                dateTime={time}
                className="font-serif font-light leading-none tracking-tight text-[var(--text-main)]"
                style={{ fontSize: "clamp(4rem, 14vw, 7rem)" }}
              >
                {time}
              </time>
              {date ? (
                <p className="mt-3 font-sans text-xs uppercase tracking-[0.18em] text-[var(--text-muted)]">
                  {date}
                </p>
              ) : null}
            </div>
          ) : date ? (
            <div className="flex flex-col items-center justify-center text-center sm:pr-8">
              <time
                dateTime={date}
                className="font-serif text-2xl font-light tracking-tight text-[var(--text-main)] sm:text-3xl"
              >
                {date}
              </time>
            </div>
          ) : null}

          {/* Vertical gold separator — hidden on mobile */}
          <div
            aria-hidden="true"
            className="hidden self-stretch bg-[var(--accent-gold)] opacity-30 sm:block"
          />

          {/* Countdown inline — editorial variant with diagonal gold seps */}
          {enabled ? (
            <div className="flex flex-col items-center justify-center sm:pl-8">
              <Suspense
                fallback={
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {["—", "—", "—", "—"].map((v, i) => (
                      <div key={i} className="px-2 py-3">
                        <div className="font-serif text-2xl tabular-nums text-[var(--text-main)]">
                          {v}
                        </div>
                      </div>
                    ))}
                  </div>
                }
              >
                <Countdown
                  targetDate={targetDate}
                  title={countdown.title}
                  variant="editorial"
                  className="w-full"
                />
              </Suspense>
              {countdown.title?.trim() ? (
                <p className="mt-3 font-sans text-[11px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
                  {countdown.title.trim()}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Bottom thin gold rule */}
        <div
          aria-hidden="true"
          className="mx-auto mt-8 h-px max-w-sm bg-[var(--accent-gold)] opacity-20 sm:mt-10"
        />
      </div>
    </section>
  );
}
