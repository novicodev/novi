

import { useEffect, useState } from "./react.js";









export function computeTimeLeft(
  target                           ,
  now = Date.now(),
)                  {
  if (!target) return null;
  const targetMs = new Date(target).getTime();
  if (Number.isNaN(targetMs)) return null;
  const diff = targetMs - now;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
  }
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff / 3_600_000) % 24),
    minutes: Math.floor((diff / 60_000) % 60),
    seconds: Math.floor((diff / 1_000) % 60),
    isExpired: false,
  };
}

export function useCountdown(
  target                           ,
  options                          ,
)                  {
  const intervalMs = options?.intervalMs ?? 60_000;
  const [timeLeft, setTimeLeft] = useState                 (null);

  useEffect(() => {
    const update = () => setTimeLeft(computeTimeLeft(target));
    update();
    if (!target) return;
    const id = window.setInterval(update, intervalMs);
    return () => window.clearInterval(id);
  }, [target, intervalMs]);

  return timeLeft;
}
