import type { CSSProperties } from "react";
import styles from "./Invitation.module.css";

const WING = "M50 42C46 28 37 10 20 8 7 7 1 17 4 30 7 44 19 49 39 48 25 51 13 58 14 70 26 71 40 61 50 50Z";

export type ButterflyTone = "white" | "gold" | "pink" | "black" | "red" | "blue";

/** Decorative; the flight is CSS and stops with reduced motion. */
export function Butterfly({ tone, x, y, size, delay }: { tone: ButterflyTone; x: number; y: number; size: number; delay: number }) {
  const style = { left: `${x}%`, top: `${y}%`, width: size, "--delay": `${delay}s` } as CSSProperties;
  const wing = <svg viewBox="0 0 50 82"><path d={WING} /><path className={styles.wingSpot} d="M21 18C14 17 10 22 12 28 14 33 20 34 26 30 28 25 26 20 21 18ZM29 42C23 39 18 42 18 47 20 51 27 52 33 48Z" /></svg>;
  return <span className={styles.butterfly} data-tone={tone} style={style} aria-hidden="true">
    <span className={styles.wing}>{wing}</span><span className={`${styles.wing} ${styles.wingRight}`}>{wing}</span>
  </span>;
}

const NUMERALS = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

/** Its hands travel from twelve to the confirmed hour; without scroll animation they simply show it. */
export function StoryClock({ hourAngle, minuteAngle }: { hourAngle: number; minuteAngle: number }) {
  const style = { "--hour": `${hourAngle}deg`, "--minute": `${minuteAngle}deg` } as CSSProperties;
  return <svg className={styles.clock} style={style} viewBox="-110 -110 220 220" aria-hidden="true">
    <circle r="106" className={styles.clockRim} /><circle r="101" className={styles.clockHairline} /><circle r="66" className={styles.clockHairline} />
    {Array.from({ length: 60 }, (_, index) => <line key={index} y1={index % 5 ? -99 : -101} y2={-96} transform={`rotate(${index * 6})`} className={styles.clockHairline} />)}
    {NUMERALS.map((numeral, index) => <text key={numeral} transform={`rotate(${index * 30}) translate(0 -75)`} textAnchor="middle" className={styles.clockNumeral}>{numeral}</text>)}
    <path className={styles.clockHour} d="M0 10C-5 0-5-14-2.4-26-8-32-7-40 0-50 7-40 8-32 2.4-26 5-14 5 0 0 10Z" />
    <path className={styles.clockMinute} d="M0 14-2.6-8-1.2-42C-4-47-3.4-52 0-63 3.4-52 4-47 1.2-42L2.6-8Z" />
    <circle r="4.5" className={styles.clockPin} />
  </svg>;
}

/** Each word lights up as the paragraph crosses the screen. Text stays intact for assistive technology. */
export function LitParagraph({ children, className }: { children: string; className?: string }) {
  const words = children.trim().split(/\s+/);
  return <p className={`${styles.lit} ${className ?? ""}`}>
    {words.map((word, index) => <span key={index} style={{ "--at": (index / words.length).toFixed(3) } as CSSProperties}>{word}{index < words.length - 1 ? " " : ""}</span>)}
  </p>;
}
