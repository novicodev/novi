"use client";

import { useCountdown } from "@/invitations/kit/countdown/useCountdown";

type CountdownProps = { target: string | null | undefined; labels?: { days: string; hours: string; minutes: string; seconds: string }; className?: string; expiredText?: string; };
const defaultLabels = { days: "Días", hours: "Horas", minutes: "Minutos", seconds: "Segundos" };
const pad = (value: number) => String(value).padStart(2, "0");

/** Accessible countdown view backed by the Kit's shared time calculation. */
export function Countdown({ target, labels = defaultLabels, className, expiredText = "El momento ha llegado." }: CountdownProps) {
  const time = useCountdown(target, { intervalMs: 1000 });
  if (!target) return null;
  if (time?.isExpired) return <p className={className} role="status">{expiredText}</p>;
  const values = time ? [time.days, time.hours, time.minutes, time.seconds] : [null, null, null, null];
  const names = [labels.days, labels.hours, labels.minutes, labels.seconds];
  const announcement = time ? `${time.days} ${labels.days}, ${time.hours} ${labels.hours}, ${time.minutes} ${labels.minutes}, ${time.seconds} ${labels.seconds}` : "Cargando cuenta regresiva";
  return <div className={className} role="timer" aria-label={announcement}>
    <div aria-hidden="true">{values.map((value, index) => <span key={names[index]}><strong>{value === null ? "—" : pad(value)}</strong><small>{names[index]}</small></span>)}</div>
    <span className="sr-only" aria-live="polite">{announcement}</span>
  </div>;
}
