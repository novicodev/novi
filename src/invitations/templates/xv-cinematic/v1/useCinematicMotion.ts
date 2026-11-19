"use client";

import { useEffect, useRef } from "react";

/** Three authored passages, not a scene engine. Initial HTML remains in normal flow. */
export function useCinematicMotion(staticView: boolean, galleryCount: number) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const opening = element.querySelector<HTMLElement>('[data-passage="opening"]')!;
    const date = element.querySelector<HTMLElement>('[data-passage="date"]')!;
    const gallery = element.querySelector<HTMLElement>('[data-passage="gallery"]');
    const celebration = element.querySelector<HTMLElement>('[data-passage="celebration"]')!;
    const passages = [opening, date, gallery, celebration].filter((node): node is HTMLElement => node !== null);
    const active = new Set<HTMLElement>();
    const pending = new Set(passages);
    const previous = new Map<HTMLElement, number>();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const short = matchMedia("(max-height: 650px)");
    let frame = 0;
    let disposed = false;
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    function write(node: HTMLElement, property: string, value: number) {
      if (previous.get(node) === value) return;
      node.style.setProperty(property, String(value));
      previous.set(node, value);
    }
    function update() {
      frame = 0;
      if (!element || element.dataset.motion !== "true" || document.hidden) return;
      // Batch only visible passages plus one terminal measurement on exit/refresh.
      const bounds = new Map([...new Set([...active, ...pending])].map(node => [node, node.getBoundingClientRect()]));
      pending.clear();
      const heroBounds = bounds.get(opening);
      const dateBounds = bounds.get(date);
      const galleryBounds = gallery ? bounds.get(gallery) : undefined;
      const momentsBounds = bounds.get(celebration);
      if (heroBounds) write(opening, "--o", clamp(-heroBounds.top / Math.max(1, heroBounds.height - innerHeight)));
      if (dateBounds) write(date, "--d", clamp(-dateBounds.top / Math.max(1, dateBounds.height - innerHeight)));
      if (gallery && galleryBounds) write(gallery, "--g", clamp((innerWidth < 760 ? innerHeight - galleryBounds.top : -galleryBounds.top) / Math.max(1, galleryBounds.height - (innerWidth < 760 ? 0 : innerHeight))));
      if (momentsBounds) write(celebration, "--line", clamp((innerHeight * .7 - momentsBounds.top) / momentsBounds.height));
    }
    function schedule() {
      if (!disposed && !document.hidden && element?.dataset.motion === "true" && (active.size || pending.size) && !frame) frame = requestAnimationFrame(update);
    }
    function refresh() {
      if (disposed) return;
      passages.forEach(node => pending.add(node));
      schedule();
    }
    function configure() {
      if (!element) return;
      element.dataset.motion = String(!staticView && !reduced.matches && !short.matches);
      if (element.dataset.motion === "true") refresh();
    }
    function visibility() {
      if (element) element.dataset.paused = String(document.hidden);
      if (!document.hidden) refresh();
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const node = entry.target as HTMLElement;
        node.dataset.active = String(entry.isIntersecting);
        if (entry.isIntersecting) active.add(node);
        else {
          active.delete(node);
          pending.add(node);
        }
      }
      schedule();
    });
    passages.forEach(node => observer.observe(node));
    configure();
    visibility();
    reduced.addEventListener("change", configure);
    short.addEventListener("change", configure);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", refresh);
    window.addEventListener("hashchange", refresh);
    document.addEventListener("visibilitychange", visibility);
    document.fonts.ready.then(refresh);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener("change", configure);
      short.removeEventListener("change", configure);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", refresh);
      window.removeEventListener("hashchange", refresh);
      document.removeEventListener("visibilitychange", visibility);
      delete element.dataset.motion;
      delete element.dataset.paused;
      passages.forEach(node => {
        node.removeAttribute("data-active");
        node.removeAttribute("style");
      });
    };
  }, [staticView, galleryCount]);
  return root;
}
