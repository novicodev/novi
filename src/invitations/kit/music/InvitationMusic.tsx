"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Song } from "../scenes/facts";
import styles from "./InvitationMusic.module.css";
import { useMusicPlayback } from "./useMusicPlayback";

type Place = "bottom" | "top";
/** Sizes of the button and its margins, the same as in the styles. */
const ROUND = 56, GAP = 14, NAME = 28;
/** Everything of the page that a guest reads or presses, as long as it can be seen now. */
function busyBoxes(root: Element, own: Element) {
  return [...root.querySelectorAll<HTMLElement>("h1, h2, [data-t], [data-written], a, input")].flatMap((node) => {
    if (own.contains(node) || node.closest("[data-spoken], dialog") || (!node.matches("[data-t], [data-written]") && node.closest("[aria-hidden=true]")) || !node.getClientRects().length) return [];
    for (let part: HTMLElement | null = node; part && part !== root; part = part.parentElement) { const { opacity, visibility } = getComputedStyle(part); if (visibility === "hidden" || Number(opacity) < 0.3) return []; }
    if (node.matches("a, input, [data-written]")) return [node.getBoundingClientRect()];
    const range = document.createRange(); range.selectNodeContents(node);
    return [...range.getClientRects()];
  });
}

/**
 * The song of the order. A browser does not let it play by itself, so it waits
 * for a touch: on the cover it says its name and then stays as a small button.
 * It goes to the other corner when it would cover a text or a button, or keeps
 * its name to itself when neither corner has room for it. It is quiet while the guest is in another app. `children` is the drawing of each
 * design, which can read `data-playing` from its button.
 */
export function InvitationMusic({ song, children }: { song: Song; children: ReactNode }) {
  const { audioRef, isPlaying, toggle, sync } = useMusicPlayback();
  const box = useRef<HTMLDivElement>(null), resume = useRef(false);
  const [place, setPlace] = useState<Place>("bottom"), [cover, setCover] = useState(true), [fits, setFits] = useState(true), [failed, setFailed] = useState(false);

  useEffect(() => {
    const own = box.current, root = own?.parentElement;
    if (!own || !root) return;
    let waiting = 0;
    const settle = () => {
      const W = document.documentElement.clientWidth, lifted = getComputedStyle(own), notice = ["--consent-space", "--action-space"].reduce((sum, name) => sum + (parseFloat(lifted.getPropertyValue(name)) || 0), 0), boxes = busyBoxes(root, own), named = Math.min(ROUND + NAME + (own.querySelector<HTMLElement>("[data-name]")?.offsetWidth ?? 0), W * 0.74);
      const free = (where: Place, width: number) => {
        const right = W - GAP, left = right - width, top = where === "top" ? Math.max(0, root.getBoundingClientRect().top) + GAP : innerHeight - notice - GAP - ROUND, bottom = top + ROUND;
        return !boxes.some((text) => text.left < right + 6 && text.right > left - 6 && text.top < bottom + 6 && text.bottom > top - 6);
      };
      const wide = own.dataset.cover !== undefined, room = (["bottom", "top"] as const).filter((where) => free(where, wide ? named : ROUND)), narrow = (["bottom", "top"] as const).filter((where) => free(where, ROUND));
      const options = room.length ? room : narrow;
      setFits(!wide || room.length > 0);
      setPlace((now) => (options.length && !options.includes(now) ? options[0] : now));
    };
    const moved = () => {
      const { top } = root.getBoundingClientRect();
      own.style.setProperty("--from-top", `${Math.max(0, top)}px`);
      setCover(top > -innerHeight * 0.3);
      clearTimeout(waiting); waiting = window.setTimeout(settle, 180);
    };
    moved();
    const stop = new AbortController(), listen = { signal: stop.signal, passive: true };
    addEventListener("scroll", moved, listen); addEventListener("resize", moved, listen);
    // The scenes place the texts of the cover a moment after the page loads.
    const later = [1200, 5200].map((time) => window.setTimeout(settle, time));
    return () => { stop.abort(); clearTimeout(waiting); later.forEach(clearTimeout); };
  }, []);
  useEffect(() => {
    const seen = () => {
      const audio = audioRef.current;
      if (!audio) return;
      if (document.hidden) { resume.current = !audio.paused; audio.pause(); } else if (resume.current) { resume.current = false; audio.play().catch(() => {}); }
    };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [audioRef]);

  const name = song.artist ? `${song.title}, de ${song.artist}` : song.title;
  const press = () => {
    setFailed(false);
    if ("mediaSession" in navigator && "MediaMetadata" in window) navigator.mediaSession.metadata = new MediaMetadata({ title: song.title, artist: song.artist });
    void toggle();
  };
  return <div ref={box} className={styles.music} data-place={place} data-cover={cover ? "" : undefined} data-open={cover && fits && !isPlaying ? "" : undefined}>
    <audio ref={audioRef} src={song.src} loop preload="none" onPlay={sync} onPause={sync} onError={() => { setFailed(true); sync(); }} />
    <button type="button" onClick={press} aria-pressed={isPlaying} aria-label={`${isPlaying ? "Pausar" : "Escuchar"} la canción: ${name}`} data-playing={isPlaying ? "" : undefined}>
      <span className={styles.name} data-name="" aria-hidden="true">{failed ? "La canción no cargó" : song.title}</span>
      <span className={styles.art} aria-hidden="true">
        {children}
        <svg className={styles.sign} viewBox="0 0 24 24">{isPlaying ? <path d="M8 6v12M16 6v12" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" /> : <path d="M8.5 5.6v12.800l10-6.4Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />}</svg>
      </span>
    </button>
    <span className={styles.status} role="status">{failed ? "No se pudo cargar la canción" : ""}</span>
  </div>;
}
