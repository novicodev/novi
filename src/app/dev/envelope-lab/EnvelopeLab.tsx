"use client";

import { useState } from "react";
import { EnvelopeOpening, openingPalettes, type OpeningPaletteName, type OpeningVariant } from "@/invitations/kit/opening";
import type { OpeningTimeline } from "@/invitations/kit/opening/timeline";
import styles from "./lab.module.css";

declare global { interface Window { __opening?: OpeningTimeline | null } }

/** Dev-only harness. Synthetic couple; no real event, RSVP or publication. */
export function EnvelopeLab({ initialVariant, initialPalette, initialSpeed, showPanel }: {
  initialVariant: OpeningVariant; initialPalette?: string; initialSpeed: number; showPanel: boolean;
}) {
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
        variant={variant} palette={colors} monogram="SJ" names={["Sandra", "Jaime"]} dateLabel="19 · 12 · 2026"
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
        <button type="button" onClick={() => setReplay((n) => n + 1)}>Reiniciar</button>
      </aside>}
    </div>
  );
}
