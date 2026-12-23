"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { artCrop } from "@/lib/portfolio/artCrop";
import site from "./site.module.css";
import styles from "./eventCarousel.module.css";

export type EventSlide = { image: string; alt: string; event: string; linkLabel: string; href: string };

/** Signed distance from the active slide, wrapping around the ring. */
export function slideOffset(index: number, active: number, total: number) {
  const distance = (index - active + total) % total;
  return distance > total / 2 ? distance - total : distance;
}

const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={back ? "M15 9H3M8 4 3 9l5 5" : "M3 9h12M10 4l5 5-5 5"} />
  </svg>
);

/** Shows the event types Novi offers. Advances alone until the visitor touches it. */
export function EventCarousel({ slides }: { slides: readonly EventSlide[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const total = slides.length;

  useEffect(() => {
    if (paused || stopped || total < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setActive((current) => (current + 1) % total), 4500);
    return () => clearInterval(timer);
  }, [paused, stopped, total]);

  const show = (index: number) => {
    setStopped(true);
    setActive((index + total) % total);
  };
  const hold = { onMouseEnter: () => setPaused(true), onMouseLeave: () => setPaused(false), onFocus: () => setPaused(true), onBlur: () => setPaused(false) };
  const current = slides[active];

  return (
    <>
      <div role="group" aria-roledescription="carrusel" aria-label="Tipos de invitación" className={styles.stage} {...hold}>
        {slides.map((slide, index) => {
          const offset = slideOffset(index, active, total);
          return (
            <Link
              key={slide.image}
              href={slide.href}
              data-pos={Math.max(-2, Math.min(2, offset))}
              className={styles.slide}
              aria-hidden={offset !== 0}
              tabIndex={offset === 0 ? undefined : -1}
              onClick={(event) => {
                if (offset === 0) return;
                event.preventDefault();
                show(index);
              }}
            >
              <Image src={slide.image} alt={slide.alt} fill sizes="(max-width: 900px) 240px, 280px" preload={index === 0} style={artCrop(slide.image)} />
            </Link>
          );
        })}
      </div>
      <div className={styles.line} />
      <div className={styles.controls} {...hold}>
        <button type="button" className={styles.arrow} aria-label="Invitación anterior" onClick={() => show(active - 1)}><Arrow back /></button>
        <div className={styles.label} aria-live={stopped ? "polite" : "off"}>
          <p>{current.event}</p>
          <Link href={current.href} className={site.textLink}>{current.linkLabel}</Link>
        </div>
        <button type="button" className={styles.arrow} aria-label="Invitación siguiente" onClick={() => show(active + 1)}><Arrow /></button>
      </div>
    </>
  );
}
