"use client";

import { useEffect, useRef } from "react";

/** Three authored passages, not a scene engine. Initial HTML remains in normal flow. */
export function useCinematicMotion(staticView: boolean) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const opening = element.querySelector<HTMLElement>('[data-passage="opening"]')!;
    const date = element.querySelector<HTMLElement>('[data-passage="date"]')!;
    const gallery = element.querySelector<HTMLElement>('[data-passage="gallery"]')!;
    const celebration = element.querySelector<HTMLElement>('[data-passage="celebration"]')!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const short = matchMedia("(max-height: 650px)");
    let frame = 0;
    let disposed = false;
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    function update() {
      frame = 0;
      if (!element || element.dataset.motion !== "true" || document.hidden) return;
      // Batch reads before writes. No React state updates while scrolling.
      const heroBounds = opening.getBoundingClientRect();
      const dateBounds = date.getBoundingClientRect();
      const galleryBounds = gallery.getBoundingClientRect();
      const momentsBounds = celebration.getBoundingClientRect();
      opening.style.setProperty("--o", String(clamp(-heroBounds.top / Math.max(1, heroBounds.height - innerHeight))));
      date.style.setProperty("--d", String(clamp(-dateBounds.top / Math.max(1, dateBounds.height - innerHeight))));
      gallery.style.setProperty("--g", String(clamp((innerWidth < 760 ? innerHeight - galleryBounds.top : -galleryBounds.top) / Math.max(1, galleryBounds.height - (innerWidth < 760 ? 0 : innerHeight)))));
      celebration.style.setProperty("--line", String(clamp((innerHeight * .7 - momentsBounds.top) / momentsBounds.height)));
    }
    function schedule() {
      if (!disposed && !frame) frame = requestAnimationFrame(update);
    }
    function configure() {
      if (!element) return;
      element.dataset.motion = String(!staticView && !reduced.matches && !short.matches);
      if (element.dataset.motion === "true") schedule();
    }
    function visibility() {
      if (element) element.dataset.paused = String(document.hidden);
      if (!document.hidden) schedule();
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) (entry.target as HTMLElement).dataset.active = String(entry.isIntersecting);
    });
    [opening, date, gallery, celebration].forEach(node => observer.observe(node));
    configure();
    visibility();
    reduced.addEventListener("change", configure);
    short.addEventListener("change", configure);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("visibilitychange", visibility);
    document.fonts.ready.then(schedule);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener("change", configure);
      short.removeEventListener("change", configure);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("visibilitychange", visibility);
      delete element.dataset.motion;
      delete element.dataset.paused;
      [opening, date, gallery, celebration].forEach(node => {
        node.removeAttribute("data-active");
        node.removeAttribute("style");
      });
    };
  }, [staticView]);
  return root;
}
