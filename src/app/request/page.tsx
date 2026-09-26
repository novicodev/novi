import type { Metadata } from "next";
import Link from "next/link";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { RequestForm } from "./RequestForm";

export const metadata: Metadata = {
  title: "Solicita tu invitación — Novi",
  description: "Cuéntanos sobre tu evento y el equipo de Novi preparará una invitación digital a medida.",
};

type SearchParams = { design?: string | string[]; variant?: string | string[] };

export default async function RequestPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  const query = searchParams ? await searchParams : undefined;
  const designParam = query?.design;
  const design = typeof designParam === "string"
    ? getPortfolioFamily(designParam)
    : undefined;
  const variantParam = query?.variant;
  const selectedVariant = design && typeof variantParam === "string"
    ? design.variants.find(({ slug }) => slug === variantParam)
    : undefined;

  return (
    <main className="landing min-h-screen px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-10 sm:gap-12">
        <Link href="/" className="text-sm uppercase tracking-[0.28em]">← Novi</Link>
        <header className="flex flex-col gap-5">
          <p className="text-sm uppercase tracking-[0.28em] text-[var(--muted-warm)]">Tu evento empieza aquí</p>
          <h1 className="max-w-3xl text-4xl font-medium tracking-tight md:text-6xl">Solicita tu invitación.</h1>
          <p className="max-w-xl text-lg text-[var(--muted-warm)]">Cuéntanos lo esencial. Nosotros nos encargamos de convertirlo en una experiencia digital memorable.</p>
        </header>
        <section className="flex flex-col gap-6 border-t border-[var(--line)] pt-7 sm:pt-9">
          <div className="novi-onboarding max-w-3xl rounded-2xl border border-border bg-card p-5 sm:p-8">
            <RequestForm selectedDesign={design ? {
              slug: design.slug,
              title: selectedVariant ? `${design.name} · ${selectedVariant.name}` : design.name,
            } : undefined} />
          </div>
        </section>
      </div>
    </main>
  );
}
