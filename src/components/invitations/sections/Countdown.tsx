"use client";

import { useEffect, useState } from "react";
import type { InvitationConfig } from "@/lib/validation/invitation";

type Props = {
  countdown: InvitationConfig["countdown"];
  eventDate: string | null | undefined;
};

type TimeLeft = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

function computeTimeLeft(target: string | null | undefined): TimeLeft | null {
  if (!target) return null;
  const t = new Date(target).getTime();
  if (Number.isNaN(t)) return null;
  const diff = t - Date.now();
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / 1000 / 60) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

export function Countdown({ countdown, eventDate }: Props) {
  if (!countdown.enabled) return null;

  const target = countdown.targetDate ?? eventDate ?? null;
  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(() =>
    computeTimeLeft(target)
  );

  useEffect(() => {
    if (!target) return;
    const id = setInterval(() => setTimeLeft(computeTimeLeft(target)), 1000);
    return () => clearInterval(id);
  }, [target]);

  if (!target || !timeLeft) return null;

  const title = countdown.title?.trim() || "Faltan";

  return (
    <section className="mx-auto max-w-2xl px-6 py-10 text-center">
      <h2 className="text-lg font-semibold tracking-wide uppercase text-muted-foreground">
        {title}
      </h2>
      <div className="mt-4 grid grid-cols-4 gap-3">
        {[
          { label: "Días", value: timeLeft.days },
          { label: "Horas", value: timeLeft.hours },
          { label: "Min", value: timeLeft.minutes },
          { label: "Seg", value: timeLeft.seconds },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-lg border bg-card px-2 py-4 text-center shadow-sm"
          >
            <div className="text-2xl font-bold tabular-nums">{item.value}</div>
            <div className="text-xs uppercase tracking-widest text-muted-foreground">
              {item.label}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
