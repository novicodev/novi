"use client";

import { useEffect, useRef } from "react";
import { Reveal } from "@/invitations/kit/motion/Reveal";

/** Only arm offscreen sections after the Kit has mounted its observer. */
export function CoverReveal() {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const page = marker.current?.parentElement;
    if (!page || !window.IntersectionObserver || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pending = Array.from(page.querySelectorAll<HTMLElement>("[data-reveal]"))
      .filter(node => node.getBoundingClientRect().top >= innerHeight);
    pending.forEach(node => node.setAttribute("data-pending", ""));
    return () => pending.forEach(node => node.removeAttribute("data-pending"));
  }, []);
  return <><span hidden ref={marker} /><Reveal /></>;
}
