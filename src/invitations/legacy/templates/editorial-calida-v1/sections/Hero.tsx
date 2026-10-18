"use client";

import { useEffect, useRef, useState } from "react";
import type { InvitationConfig } from "@/lib/validation/invitation";

type Props = {
  hero: InvitationConfig["hero"];
  event: InvitationConfig["event"];
};

export function Hero({ hero, event }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const title = hero.title?.trim() || event.name || "Tu evento";
  const subtitle = hero.subtitle?.trim() || null;

  // Add js-ready gate for CSS scroll-lock: html.js-ready body:not(.is-open){overflow:hidden}
  useEffect(() => {
    document.documentElement.classList.add("js-ready");
  }, []);

  // Toggle body is-open for scroll-lock + focus heading on open
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add("is-open");
      // focus first heading for a11y
      headingRef.current?.focus();
    } else {
      document.body.classList.remove("is-open");
    }
    return () => {
      document.body.classList.remove("is-open");
    };
  }, [isOpen]);

  return (
    <section
      aria-label="Portada"
      className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-[var(--bg-primary)] px-6 py-16 text-center"
    >
      {/* Background image + wash */}
      {hero.image ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={hero.image}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[color-mix(in_srgb,var(--bg-primary)_82%,transparent)]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[var(--brand)] opacity-[0.08]"
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[var(--bg-primary)]"
        />
      )}

      {/* Decorative top rule */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-6 h-px w-16 -translate-x-1/2 bg-[var(--accent-gold)] opacity-60 sm:top-8 sm:w-20"
      />

      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center">
        {event.protagonists ? (
          <p className="mb-3 font-sans text-[11px] uppercase tracking-[0.28em] text-[var(--text-muted)]">
            {event.protagonists}
          </p>
        ) : null}

        <h1
          ref={headingRef}
          tabIndex={-1}
          className="font-serif text-4xl font-light leading-[0.95] tracking-tight text-[var(--text-main)] outline-none sm:text-5xl md:text-6xl"
        >
          {title}
        </h1>

        {subtitle ? (
          <p className="mt-4 max-w-xl font-sans text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
            {subtitle}
          </p>
        ) : null}

        {event.date || event.time ? (
          <p className="mt-6 font-sans text-xs uppercase tracking-[0.18em] text-[var(--text-muted)]">
            {event.date ? event.date : null}
            {event.date && event.time ? " · " : null}
            {event.time ? event.time : null}
          </p>
        ) : null}

        {/* Gate action */}
        <button
          type="button"
          data-open-invitation
          aria-expanded={isOpen}
          aria-controls="invitation-content"
          onClick={() => setIsOpen(true)}
          className={`mt-10 inline-flex items-center justify-center rounded-full border border-[var(--accent-gold)] bg-transparent px-8 py-3 font-sans text-xs uppercase tracking-[0.2em] text-[var(--text-main)] transition-colors hover:bg-[var(--accent-gold)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-primary)] ${isOpen ? "hidden" : ""}`}
        >
          Abrir invitación
        </button>

        {/* Gold separator */}
        <div
          aria-hidden="true"
          className="mt-8 h-px w-12 bg-[var(--accent-gold)] opacity-50"
        />
      </div>

      {/* Noscript fallback: without JS, gate is not interactive but scroll is not locked */}
      <noscript>
        <style>{`html body:not(.is-open){overflow:auto !important}`}</style>
      </noscript>
    </section>
  );
}
