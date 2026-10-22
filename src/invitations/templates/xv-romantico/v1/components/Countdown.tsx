"use client";
import { Countdown as KitCountdown } from "@/invitations/kit/countdown/Countdown";
import { resolveComponentVariant, type ComponentVariant } from "@/invitations/kit/variants";
import { xvRomanticoV1Components } from "../presentation";
import styles from "../Invitation.module.css";

/** Variant is supplied by release code, never project/client data. */
export function Countdown({ target, variant = xvRomanticoV1Components.countdown.default }: { target: string; variant?: ComponentVariant<"countdown"> }) {
  const selected = resolveComponentVariant("countdown", variant, xvRomanticoV1Components.countdown.supported);
  return <KitCountdown target={target} variant={selected} className={selected === "classic" ? styles.countdown : styles.countdownEditorial} />;
}
