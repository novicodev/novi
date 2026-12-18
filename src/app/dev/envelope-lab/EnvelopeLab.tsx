"use client";

import { useState } from "react";
import { EnvelopeOpening, SprigEmblem, openingPalettes, type OpeningPaletteName, type OpeningVariant } from "@/invitations/kit/opening";
import type { OpeningTimeline } from "@/invitations/kit/opening/timeline";
import styles from "./lab.module.css";

declare global { interface Window { __opening?: OpeningTimeline | null } }

/** Dev-only harness. Synthetic couple; no real event, RSVP or publication. */
/** Lab-only keepsake: a stylised cream bloom, to judge the "object in the dark" beat. */
function Bloom() {
  const petals = [0, 72, 144, 216, 288];
  return (
    <svg viewBox="-100 -100 200 200" width="62%" aria-hidden="true" style={{ filter: "drop-shadow(0 14px 18px rgba(20,10,4,.5))" }}>
      <defs>
        <radialGradient id="petal" cx="50%" cy="80%" r="80%"><stop offset="0" stopColor="#f4e3c2" /><stop offset=".6" stopColor="#fbf3e3" /><stop offset="1" stopColor="#ffffff" /></radialGradient>
      </defs>
      {petals.map((a) => <ellipse key={a} cx="0" cy="-46" rx="30" ry="48" fill="url(#petal)" stroke="#e6d2ad" strokeWidth=".8" transform={`rotate(${a})`} />)}
      {petals.map((a) => <path key={`v${a}`} d="M0 -8V-80" stroke="#e1c99e" strokeWidth=".7" opacity=".7" transform={`rotate(${a})`} />)}
      <circle r="11" fill="#e9b34f" /><circle r="6" fill="#c9821f" />
      {[...Array(9)].map((_, i) => <circle key={i} cx={Math.cos(i * 0.7) * 17} cy={Math.sin(i * 0.7) * 17} r="2.4" fill="#d7952f" />)}
    </svg>
  );
}

export function EnvelopeLab({ initialVariant, initialPalette, initialSpeed, showPanel, initialKeepsake }: {
  initialVariant: OpeningVariant; initialPalette?: string; initialSpeed: number; showPanel: boolean; initialKeepsake: boolean;
}) {
  const [keepsake, setKeepsake] = useState(initialKeepsake);
  const [variant, setVariant] = useState<OpeningVariant>(initialVariant);
  const [palette, setPalette] = useState<OpeningPaletteName>(initialPalette && initialPalette in openingPalettes ? (initialPalette as OpeningPaletteName) : "sage-gold");
  const [speed, setSpeed] = useState(initialSpeed);
  const [replay, setReplay] = useState(0);
  const [opened, setOpened] = useState(false);
  const panel = showPanel;

  const colors = openingPalettes[palette];
  return (
    <div className={styles.lab} style={{ background: colors.card, color: colors.ink }}>
      <EnvelopeOpening
        variant={variant} palette={colors} monogram="SJ" emblem={variant === "fourfold" ? <SprigEmblem /> : undefined} keepsake={variant === "fourfold" && keepsake ? <Bloom /> : undefined} names={["Sandra", "Jaime"]} dateLabel="19 · 12 · 2026"
        openLabel="Abrir la invitación de Sandra y Jaime" speed={speed} replayKey={replay}
        anchors={() => ({
          kicker: document.querySelector<HTMLElement>('[data-envelope-anchor="kicker"]'),
          first: document.querySelector<HTMLElement>('[data-envelope-anchor="first"]'),
          amp: document.querySelector<HTMLElement>('[data-envelope-anchor="amp"]'),
          second: document.querySelector<HTMLElement>('[data-envelope-anchor="second"]'),
          date: document.querySelector<HTMLElement>('[data-envelope-anchor="date"]'),
        })}
        onTimeline={(t) => { window.__opening = t; }}
        onOpen={() => setOpened(false)}
        onOpened={() => setOpened(true)}
      />
      <main className={styles.hero} data-opened={opened}>
        <p className={styles.kicker} data-envelope-anchor="kicker">¡NOS CASAMOS!</p>
        <h1 className={styles.names}>
          <span data-envelope-anchor="first">Sandra</span>
          <em data-envelope-anchor="amp">&amp;</em>
          <span data-envelope-anchor="second">Jaime</span>
        </h1>
        <p className={styles.date} data-envelope-anchor="date">19 · 12 · 2026</p>
        <p className={styles.note}>Muestra ficticia · laboratorio de apertura</p>
      </main>
      {panel && <aside className={styles.panel}>
        <label>Variante
          <select value={variant} onChange={(e) => { setVariant(e.target.value as OpeningVariant); setReplay((n) => n + 1); }}>
            <option value="fullscreen">fullscreen · sobre a pantalla completa</option>
            <option value="stationery">stationery · sobre sobre fondo</option>
            <option value="fourfold">fourfold · cuatro solapas (referencia)</option>
          </select>
        </label>
        <label>Paleta
          <select value={palette} onChange={(e) => { setPalette(e.target.value as OpeningPaletteName); setReplay((n) => n + 1); }}>
            {Object.keys(openingPalettes).map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
        <label>Ritmo ×{speed.toFixed(1)}
          <input type="range" min={0.6} max={3} step={0.1} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
        </label>
        <label><span><input type="checkbox" checked={keepsake} onChange={(e) => { setKeepsake(e.target.checked); setReplay((n) => n + 1); }} /> flor en el interior</span></label>
        <button type="button" onClick={() => setReplay((n) => n + 1)}>Reiniciar</button>
      </aside>}
    </div>
  );
}
