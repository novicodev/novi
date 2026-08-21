"use client";

import { useEffect, useRef } from "react";
import type { InvitationConfig } from "@/lib/validation/invitation";

type Props = {
  event: InvitationConfig["event"];
  hero?: InvitationConfig["hero"];
};

export function Footer({ event, hero }: Props) {
  const sectionRef = useRef<HTMLElement>(null);

  // IntersectionObserver for data-reveal on this section (progressive, respects reduced motion via CSS)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    // If user prefers reduced motion, CSS already disables transition — still mark visible
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      el.classList.add("is-visible");
      return;
    }
    const targets = el.querySelectorAll<HTMLElement>("[data-reveal]");
    // Ensure footer itself reveals
    const toObserve: Element[] = [el, ...Array.from(targets)];
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
    );
    toObserve.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, []);

  const image = hero?.image?.trim() || null;
  const name = event.name?.trim() || "Invitación";

  return (
    <footer
      ref={sectionRef}
      data-reveal
      aria-label="Pie de página"
      className="relative flex min-h-[95svh] flex-col items-center justify-center overflow-hidden bg-[var(--text-main)] px-6 py-16 text-center sm:px-8 sm:py-20"
    >
      {/* Background photo + overlay color-mix 78% */}
      {image ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background: "color-mix(in srgb, var(--text-main) 78%, transparent)",
            }}
          />
          {/* Extra brand tint 8% for warmth */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[var(--brand)] opacity-[0.08]"
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[var(--text-main)]"
        />
      )}

      <div className="relative z-10 mx-auto max-w-2xl">
        <p className="font-serif text-3xl font-light leading-none tracking-tight text-white sm:text-4xl">
          {name}
        </p>
        <div
          aria-hidden="true"
          className="mx-auto mt-6 h-px w-12 bg-white/40"
        />
        <p className="mt-6 font-sans text-xs uppercase tracking-[0.2em] text-white/70">
          Hecho con Novi
        </p>
        <p className="mt-2 font-sans text-xs leading-relaxed text-white/50">
          Comparte este enlace para invitar a tus seres queridos
        </p>
      </div>
    </footer>
  );
}
