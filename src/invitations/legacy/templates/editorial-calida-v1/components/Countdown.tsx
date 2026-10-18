"use client";

import { useCountdown } from "@/invitations/kit/countdown/useCountdown";

type CountdownProps = {
  targetDate: string | null | undefined;
  title?: string | null;
  variant?: "default" | "editorial";
  className?: string;
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Shared countdown: behavior (compute, throttled state, aria-live) lives here.
 * Layout/seps are injected by template via variant.
 * SSR placeholder "—" avoids hydration mismatch — Client hydrates with real values.
 */
export function Countdown({
  targetDate,
  title,
  variant = "default",
  className,
}: CountdownProps) {
  const timeLeft = useCountdown(targetDate);

  // SSR placeholder — avoids mismatch before hydration
  const isPlaceholder = timeLeft === null && !!targetDate;
  const isExpired = timeLeft?.isExpired === true;

  const displayTitle = title?.trim() || "Faltan";
  const ariaLabel = timeLeft
    ? isExpired
      ? "¡Hoy es el día!"
      : `${timeLeft.days} días, ${timeLeft.hours} horas, ${timeLeft.minutes} minutos, ${timeLeft.seconds} segundos`
    : isPlaceholder
      ? "Cargando cuenta regresiva"
      : "Fecha no disponible";

  if (!targetDate) return null;

  if (isExpired) {
    return (
      <div
        role="timer"
        aria-label={ariaLabel}
        aria-live="polite"
        className={className}
      >
        <p className="text-center text-lg font-semibold">¡Hoy es el día!</p>
      </div>
    );
  }

  const items =
    timeLeft != null
      ? [
          { label: "Días", value: pad2(timeLeft.days) },
          { label: "Horas", value: pad2(timeLeft.hours) },
          { label: "Min", value: pad2(timeLeft.minutes) },
          { label: "Seg", value: pad2(timeLeft.seconds) },
        ]
      : [
          { label: "Días", value: "—" },
          { label: "Horas", value: "—" },
          { label: "Min", value: "—" },
          { label: "Seg", value: "—" },
        ];

  const isEditorial = variant === "editorial";

  return (
    <div role="timer" aria-label={ariaLabel} className={className}>
      {/* Grid visible — aria-live off so it does not spam AT on each tick */}
      <div
        aria-live="off"
        aria-atomic="true"
        className={
          isEditorial
            ? "grid grid-cols-[1.05fr_1px_1px_0.95fr] gap-0 sm:grid-cols-[1.05fr_1px_0.95fr]"
            : "grid grid-cols-4 gap-3"
        }
      >
        {items.map((item, idx) => (
          <div key={item.label} className="contents">
            <div
              className={
                isEditorial
                  ? "flex flex-col items-center justify-center px-2 py-3 text-center sm:px-4"
                  : "rounded-lg border bg-card px-2 py-4 text-center shadow-sm"
              }
            >
              <div
                className={
                  isEditorial
                    ? "font-serif text-3xl font-light tabular-nums tracking-tight text-[var(--text-main)] sm:text-4xl"
                    : "text-2xl font-bold tabular-nums"
                }
              >
                {item.value}
              </div>
              <div
                className={
                  isEditorial
                    ? "mt-1 text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)]"
                    : "text-xs uppercase tracking-widest text-muted-foreground"
                }
              >
                {item.label}
              </div>
            </div>
            {/* Separator — editorial diagonal gold, default none */}
            {isEditorial && idx < items.length - 1 ? (
              <div
                aria-hidden="true"
                className="flex items-center justify-center self-stretch"
              >
                <span className="h-10 w-px rotate-[18deg] bg-[var(--accent-gold)] opacity-60 sm:h-12" />
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {/* Polite live region — single node updated via ariaLabel */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {ariaLabel}
      </div>

      {displayTitle ? (
        <p className="sr-only" aria-hidden="true">
          {displayTitle}
        </p>
      ) : null}
    </div>
  );
}
