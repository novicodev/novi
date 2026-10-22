"use client";
import { useCountdown } from "./useCountdown";
import { componentVariantSchemas, type ComponentVariant } from "../variants";
import styles from "./Countdown.module.css";

export type CountdownProps = { target: string | null | undefined; variant: ComponentVariant<"countdown">; className?: string };
const units = ["days", "hours", "minutes", "seconds"] as const;
const labels = ["días", "horas", "minutos", "segundos"] as const;

/** Shared release view. Shared Runtime's existing primitive remains independent. */
export function Countdown({ target, variant: requested, className }: CountdownProps) {
  const variant = componentVariantSchemas.countdown.parse(requested);
  const remaining = useCountdown(target, { intervalMs: 1_000 });
  if (!target || Number.isNaN(new Date(target).getTime())) return null;
  const unit = (index: number) => <div key={units[index]}>
    <b>{remaining ? String(remaining[units[index]]).padStart(2, "0") : "—"}</b><span>{labels[index]}</span>
  </div>;
  return <div className={variant === "classic" ? className : `${styles.editorial} ${className ?? ""}`} aria-label="Tiempo hasta la celebración" aria-live="off" data-variant={variant === "editorial" ? variant : undefined}>
    {variant === "classic" ? units.map((_, index) => unit(index)) : <>
      <div className={styles.days}>{unit(0)}</div>
      <div className={styles.units}>{units.slice(1).map((_, index) => unit(index + 1))}</div>
    </>}
  </div>;
}
