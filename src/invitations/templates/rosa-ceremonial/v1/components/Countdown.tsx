"use client";
import { useCountdown } from "@/invitations/kit/countdown/useCountdown";
import styles from "../Invitation.module.css";

export function Countdown({ target }: { target: string }) {
  const remaining = useCountdown(target, { intervalMs: 1_000 });
  return <div className={styles.countdown} aria-label="Tiempo hasta la celebración" aria-live="off">
    {(["days", "hours", "minutes", "seconds"] as const).map((key, index) => <div key={key}>
      <b>{remaining ? String(remaining[key]).padStart(2, "0") : "—"}</b><span>{["días", "horas", "minutos", "segundos"][index]}</span>
    </div>)}
  </div>;
}
