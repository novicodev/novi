import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { availablePortfolioDemos, getPortfolioFamily } from "@/lib/portfolio/catalog";
import { createClient } from "@/lib/supabase/server";
import { RequestForm } from "./RequestForm";

export const metadata: Metadata = {
  title: "Solicita tu invitación — Novi",
  description: "Cuéntanos sobre tu evento y el equipo de Novi preparará una invitación digital a medida.",
};

type SearchParams = {
  design?: string | string[];
  family?: string | string[];
  variant?: string | string[];
  eventType?: string | string[];
};

const requestEventTypes = ["boda", "xv", "cumpleanos", "otro"] as const;

export default async function RequestPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  const query = searchParams ? await searchParams : undefined;
  const designParam = query?.design;
  const legacyFamily = typeof designParam === "string"
    ? getPortfolioFamily(designParam)
    : undefined;
  const familyParam = query?.family;
  const family = typeof familyParam === "string"
    ? getPortfolioFamily(familyParam)
    : legacyFamily;
  const variantParam = query?.variant;
  const selectedVariant = family
    ? (typeof variantParam === "string"
      ? family.variants.find(({ slug }) => slug === variantParam)
      : undefined) ?? family.variants.find(({ slug }) => slug === family.primaryVariant) ?? family.variants[0]
    : undefined;
  const eventTypeParam = query?.eventType;
  const requestedEventType = typeof eventTypeParam === "string"
    && requestEventTypes.includes(eventTypeParam as (typeof requestEventTypes)[number])
    ? eventTypeParam as (typeof requestEventTypes)[number]
    : undefined;
  const selectedEventType = requestedEventType && (!family || family.requestEventTypes.includes(requestedEventType))
    ? requestedEventType
    : family?.requestEventTypes.length === 1 ? family.requestEventTypes[0] : undefined;
  const selectableDesigns = family && !availablePortfolioDemos.includes(family)
    ? [...availablePortfolioDemos, family]
    : availablePortfolioDemos;

  // Keep old `/request?design=<family>` links working while normalizing the
  // browser URL and posting only the validated family/variant contract.
  if (legacyFamily && !familyParam) {
    const params = new URLSearchParams({
      family: legacyFamily.slug,
      variant: selectedVariant?.slug ?? legacyFamily.primaryVariant,
    });
    if (selectedEventType) params.set("eventType", selectedEventType);
    redirect(`/request?${params.toString()}`);
  }

  const { data: packages } = await (await createClient()).from("packages").select("id, name").order("name");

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
            <RequestForm
              packages={packages ?? []}
              families={selectableDesigns.map((item) => ({
                slug: item.slug,
                name: item.name,
                variants: item.variants.map(({ slug, name }) => ({ slug, name })),
              }))}
              selectedDesign={family && selectedVariant ? {
                familySlug: family.slug,
                variantSlug: selectedVariant.slug,
              } : undefined}
              selectedEventType={selectedEventType}
            />
          </div>
        </section>
      </div>
    </main>
  );
}
