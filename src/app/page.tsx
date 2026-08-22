import type { Metadata } from "next";
import { Wordmark } from "@/components/landing/Wordmark";
import { HeroCollage } from "@/components/landing/HeroCollage";
import { StorySteps } from "@/components/landing/StorySteps";
import { GalleryGrid } from "@/components/landing/GalleryGrid";
import { ClosingCta } from "@/components/landing/ClosingCta";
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
 * ClosingCta.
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

        <StorySteps />

        <GalleryGrid />

        <ClosingCta />
      </main>
    </div>
  );
}
