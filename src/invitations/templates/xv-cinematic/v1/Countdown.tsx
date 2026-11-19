"use client";

import { useCountdown } from "@/invitations/kit/countdown/useCountdown";
import styles from "./Invitation.module.css";

export function Countdown({ target }: { target: string }) {
  const left = useCountdown(target);
  return <div className={styles.countdown} aria-label="Cuenta regresiva a la fecha de muestra">
    {([['Días', left?.days], ['Horas', left?.hours], ['Minutos', left?.minutes]] as const).map(([label, value]) => <div key={label}>
      <span>{value == null ? "—" : String(value).padStart(2, "0")}</span><small>{label}</small>
    </div>)}
    <p>{left?.isExpired ? "La fecha de muestra ha llegado" : "Cada día, un poco más cerca"}</p>
  </div>;
}
