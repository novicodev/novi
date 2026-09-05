"use client";

import { useCountdown } from "@/invitations/kit/countdown/useCountdown";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function CatalinaCountdown({ startsAt }: { startsAt: string }) {
  const time = useCountdown(startsAt, { intervalMs: 1_000 });
  const values = time
    ? [time.days, time.hours, time.minutes, time.seconds].map(pad)
    : ["—", "—", "—", "—"];
  const labels = ["días", "horas", "minutos", "segundos"];
  const accessible = time?.isExpired
    ? "¡Hoy es el gran día!"
    : time
      ? `${time.days} días, ${time.hours} horas, ${time.minutes} minutos y ${time.seconds} segundos`
      : "Cargando cuenta regresiva";

  return (
    <div className="countdown" role="timer" aria-label={accessible}>
      <div aria-live="off" className="countdown-values">
        {values.map((value, index) => (
          <div key={labels[index]}>
            <b>{value}</b>
            <span>{labels[index]}</span>
          </div>
        ))}
      </div>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {accessible}
      </span>
      <p className="countdown-note">
        {time?.isExpired ? "¡Hoy es el gran día!" : `Faltan ${values[0]} días para la gran noche.`}
        {" ¡Te esperamos!"}
      </p>
    </div>
  );
}
