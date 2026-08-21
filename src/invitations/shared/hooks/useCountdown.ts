"use client";

import { useEffect, useState } from "react";

export type TimeLeft = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
};

/**
 * Pure compute — no side effects, testable without DOM.
 * Returns null for missing/invalid target.
 * Returns isExpired=true with zeros when countdown has passed.
 */
export function computeTimeLeft(
  target: string | null | undefined
): TimeLeft | null {
  if (!target) return null;
  const t = new Date(target).getTime();
  if (Number.isNaN(t)) return null;
  const diff = t - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
  }
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / 1000 / 60) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    isExpired: false,
  };
}

/**
 * Client hook: throttled tick without hydration mismatch.
 * SSR renders placeholder ("—") — hook only runs on client.
 * Default interval 60s (Reserve); pass 1000 only if design needs seconds.
 */
export function useCountdown(
  target: string | null | undefined,
  opts?: { intervalMs?: number }
): TimeLeft | null {
  const intervalMs = opts?.intervalMs ?? 60_000;

  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(() =>
    computeTimeLeft(target)
  );

  useEffect(() => {
    if (!target) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sync reset when target clears is intentional and cheap
      setTimeLeft(null);
      return;
    }
    // Re-compute immediately when target changes
    setTimeLeft(computeTimeLeft(target));

    const id = setInterval(() => {
      setTimeLeft(computeTimeLeft(target));
    }, intervalMs);

    return () => clearInterval(id);
  }, [target, intervalMs]);

  return timeLeft;
}
