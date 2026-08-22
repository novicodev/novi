import type { Metadata } from "next";
import { Wordmark } from "@/components/landing/Wordmark";
import { HeroCollage } from "@/components/landing/HeroCollage";
import { GalleryGrid } from "@/components/landing/GalleryGrid";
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
 *
 * Section order (R5): Wordmark → HeroCollage → StorySteps → GalleryGrid →
 * ClosingCta. PR3 will mount StorySteps between HeroCollage and GalleryGrid,
 * and ClosingCta after GalleryGrid.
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
        <HeroCollage />

        {/* PR3 mounts <StorySteps /> (Cuéntanos → Creamos → Compártela). */}
        <section data-reveal aria-label="Cómo funciona" />

        <GalleryGrid />

        {/* PR3 mounts <ClosingCta /> (pill tinta → /admin/events). */}
        <section data-reveal aria-label="Crear mi invitación" />
      </main>
    </div>
  );
}
