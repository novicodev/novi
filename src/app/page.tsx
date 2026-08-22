import type { Metadata } from "next";
import { Wordmark } from "@/components/landing/Wordmark";
import { Reveal } from "@/invitations/shared/components/Reveal";

export const metadata: Metadata = {
  title: "Novi — Invitaciones digitales editoriales",
  description:
    "Invitaciones digitales con espíritu editorial. La marca permanece, los eventos cambian: crea, edita y comparte la tuya en minutos.",
  openGraph: {
    title: "Novi — Invitaciones digitales editoriales",
    description:
      "Invitaciones digitales con espíritu editorial. La marca permanece, los eventos cambian.",
    locale: "es_ES",
    type: "website",
  },
};

/**
 * Public editorial landing (public-landing R1). Static RSC: no DB reads,
 * fully cacheable. Brand tokens are scoped to the `.landing` root (ADR-0003).
 * Never add `js-ready` here — globals.css turns it into a global scroll lock.
 */
export default function LandingPage() {
  return (
    <div className="landing overflow-x-hidden">
      {/* Shared reveal primitive — mounted once; observes all [data-reveal]. */}
      <Reveal />

      <header data-reveal className="flex justify-center pt-10 pb-14">
        <Wordmark />
      </header>

      <main className="mx-auto w-full max-w-6xl px-6">
        {/* PR2 replaces this static hero slot with <HeroCollage />:
            same claim, wrapped in the pure-CSS two-layer crossfade. */}
        <section data-reveal aria-labelledby="landing-claim" className="py-16 md:py-24">
          <p className="text-sm uppercase tracking-[0.28em] text-[var(--muted-warm)]">
            la marca permanece, los eventos cambian
          </p>
          <h1 id="landing-claim" className="mt-6 max-w-3xl text-4xl leading-tight font-medium md:text-6xl">
            Tu evento merece algo especial desde el principio.
          </h1>
        </section>

        {/* PR3 mounts <StorySteps /> (Cuéntanos → Creamos → Compártela). */}
        <section data-reveal aria-label="Cómo funciona" />

        {/* PR2 mounts <GalleryGrid /> (universos de invitaciones). */}
        <section data-reveal aria-label="Universos de invitaciones" />

        {/* PR3 mounts <ClosingCta /> (pill tinta → /admin/events). */}
        <section data-reveal aria-label="Crear mi invitación" />
      </main>
    </div>
  );
}
