"use client";
import { useEffect, useRef, useState, type FocusEvent, type PointerEvent } from "react";
import Image from "next/image";
import site from "./site.module.css";
import styles from "./eventCarousel.module.css";

export type EventSlide = { image: string; video: string; alt: string; name: string; facts: string; href: string };

/** What the center arch shows: its cover, its clip, the clip stopped by the visitor, or the cover again after the clip. */
type Clip = "cover" | "playing" | "held" | "ended";

/** Signed distance from the active slide, wrapping around the ring. */
export function slideOffset(index: number, active: number, total: number) {
  const distance = (index - active + total) % total;
  return distance > total / 2 ? distance - total : distance;
}

/** Slides to advance for a drag: past 40 px and more horizontal than vertical. */
export function swipeStep(dx: number, dy: number) {
  if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}

const savesData = () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={back ? "M15 9H3M8 4 3 9l5 5" : "M3 9h12M10 4l5 5-5 5"} />
  </svg>
);

/**
 * Designs of the home page; each slide opens its own demo. The one in the center plays its clip once
 * and then the next one comes, until the visitor takes over. Nothing moves or downloads a clip before
 * the page has loaded. With reduced motion everything stays still, and with data saver only the covers pass.
 */
export function EventCarousel({ slides }: { slides: readonly EventSlide[] }) {
  const [active, setActive] = useState(0);
  const [clip, setClip] = useState<Clip>("cover");
  const [running, setRunning] = useState(false);
  const [visible, setVisible] = useState(true);
  const [paused, setPaused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const total = slides.length;
  const stage = useRef<HTMLDivElement>(null);
  const players = useRef<(HTMLVideoElement | null)[]>([]);
  const held = useRef(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    if (stage.current) observer.observe(stage.current);
    const start = () => setRunning(true);
    // A tick later, so the covers already on their way go first.
    const timer = document.readyState === "complete" ? setTimeout(start, 0) : undefined;
    window.addEventListener("load", start, { once: true });
    return () => { observer.disconnect(); clearTimeout(timer); window.removeEventListener("load", start); };
  }, []);

  useEffect(() => {
    const player = players.current[active];
    if (!player || !running || !visible || held.current || savesData()) return;
    player.currentTime = 0;
    // A phone in low-power mode refuses to play: the cover stays.
    void player.play().catch(() => {});
    return () => player.pause();
  }, [active, running, visible]);

  const waiting = running && visible && !paused && !stopped && total > 1 && (clip === "cover" || clip === "ended");
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => { setClip("cover"); setActive((current) => (current + 1) % total); }, clip === "ended" ? 700 : 4500);
    return () => clearTimeout(timer);
  }, [waiting, clip, active, total]);

  const show = (index: number) => {
    held.current = false;
    setStopped(true);
    setClip("cover");
    setActive((index + total) % total);
  };
  const moving = !stopped || clip === "playing";
  const toggle = () => {
    const player = players.current[active];
    held.current = moving;
    setStopped(moving);
    if (moving) {
      if (clip === "playing") setClip("held");
      player?.pause();
    } else if (!savesData()) void player?.play().catch(() => {});
  };
  const startDrag = (event: PointerEvent) => {
    drag.current = { x: event.clientX, y: event.clientY };
    swiped.current = false;
  };
  const moveDrag = (event: PointerEvent) => {
    if (!drag.current) return;
    const step = swipeStep(event.clientX - drag.current.x, event.clientY - drag.current.y);
    if (!step) return;
    drag.current = null;
    swiped.current = true;
    show(active + step);
  };
  const endDrag = () => { drag.current = null; };
  // The visitor is looking or about to press. A tap also "enters", but never leaves; and the pause button keeps the focus after a press.
  const hold = {
    onPointerEnter: (event: PointerEvent) => { if (event.pointerType === "mouse") setPaused(true); },
    onPointerLeave: () => setPaused(false),
    onFocus: (event: FocusEvent) => setPaused(!event.target.closest("[data-toggle]")),
    onBlur: () => setPaused(false),
  };
  const current = slides[active];

  return (
    <>
      <div ref={stage} role="group" aria-roledescription="carrusel" aria-label="Diseños de invitación" className={styles.stage} {...hold} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
        {slides.map((slide, index) => {
          const offset = slideOffset(index, active, total);
          const center = offset === 0;
          return (
            <a
              key={slide.image}
              draggable={false}
              href={slide.href}
              data-pos={Math.max(-2, Math.min(2, offset))}
              className={styles.slide}
              aria-hidden={!center}
              tabIndex={center ? undefined : -1}
              onClick={(event) => {
                if (swiped.current && event.detail > 0) { event.preventDefault(); return; }
                if (center) return;
                event.preventDefault();
                show(index);
              }}
            >
              <Image src={slide.image} alt={slide.alt} fill draggable={false} sizes="(max-width: 900px) 220px, 280px" preload={index === 0} />
              <video
                ref={(element) => { players.current[index] = element; }}
                src={slide.video} muted playsInline preload="none" aria-hidden="true" tabIndex={-1}
                data-shown={(center && (clip === "playing" || clip === "held")) || undefined}
                onPlaying={() => { if (center) setClip("playing"); }}
                onPause={() => { if (center) setClip((now) => now === "playing" ? "cover" : now); }}
                onEnded={() => { if (center) setClip("ended"); }}
              />
            </a>
          );
        })}
      </div>
      <div className={styles.line} />
      <div className={styles.controls} {...hold}>
        <button type="button" className={styles.arrow} aria-label="Invitación anterior" onClick={() => show(active - 1)}><Arrow back /></button>
        <div className={styles.label}>
          <div aria-live={stopped ? "polite" : "off"}>
            <p>{current.name}</p>
            <p className={styles.facts}>{current.facts}</p>
          </div>
          <div className={styles.actions}>
            <a href={current.href} className={site.textLink}>Ver demo</a>
            {running && <button type="button" data-toggle="" className={styles.toggle} aria-label={moving ? "Pausar" : "Reproducir"} onClick={toggle}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                {moving ? <path d="M6.5 5v8M11.5 5v8" /> : <path d="M6 4.5v9l7-4.5Z" fill="currentColor" />}
              </svg>
            </button>}
          </div>
        </div>
        <button type="button" className={styles.arrow} aria-label="Invitación siguiente" onClick={() => show(active + 1)}><Arrow /></button>
      </div>
    </>
  );
}
