"use client";

import { useCountdown } from "@/invitations/kit/countdown/useCountdown";

export function IsabellaCountdown({ target }: { target: string }) {
  const left = useCountdown(target, { intervalMs: 1000 });
  if (!left) return null;

  return (
    <div className="isabella-countdown" aria-label="Cuenta regresiva">
      <strong>{left.days}</strong><span>días</span>
      <strong>{left.hours}</strong><span>horas</span>
      <strong>{left.minutes}</strong><span>min</span>
    </div>
  );
}
