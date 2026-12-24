import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { designCode, designLabel, getPortfolioFamily, portfolioFamilySlugs, variantCode } from "@/lib/portfolio/catalog";

type FamilyPageProps = {
  params: Promise<{ familySlug: string }>;
  searchParams?: Promise<{ variant?: string | string[] }>;
};

function getSelectedVariant(
  family: NonNullable<ReturnType<typeof getPortfolioFamily>>,
  requestedSlug?: string | string[],
) {
  const requestedVariant = typeof requestedSlug === "string"
    ? family.variants.find(({ slug }) => slug === requestedSlug)
    : undefined;
  return requestedVariant
    ?? family.variants.find(({ slug }) => slug === family.primaryVariant)
    ?? family.variants[0];
}

export function generateStaticParams() {
  return portfolioFamilySlugs.map((familySlug) => ({ familySlug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: FamilyPageProps): Promise<Metadata> {
  const family = getPortfolioFamily((await params).familySlug);
  if (!family) return {};

  const selectedVariant = getSelectedVariant(family);
  return {
    metadataBase: new URL("https://novi.com.co"),
    title: `${designLabel(family)} — Novi`,
    description: family.description,
    alternates: { canonical: family.familyRoute },
    openGraph: {
      title: `${designLabel(family)} — Invitación digital Novi`,
      description: family.description,
      url: family.familyRoute,
      locale: "es_ES",
      type: "website",
      images: [{ url: selectedVariant.thumbnail, alt: selectedVariant.alt }],
    },
  };
}

export default async function PortfolioFamilyPage({ params, searchParams }: FamilyPageProps) {
  const family = getPortfolioFamily((await params).familySlug);
  if (!family) notFound();

  const query = searchParams ? await searchParams : undefined;
  const selectedVariant = getSelectedVariant(family, query?.variant);
  if (!selectedVariant) notFound();
  const requestParams = new URLSearchParams({
    family: family.slug,
    variant: selectedVariant.slug,
  });
  if (family.requestEventTypes.length === 1) {
    requestParams.set("eventType", family.requestEventTypes[0]);
  }
  const requestHref = `/invitaciones/${family.slug}/configurar?${requestParams.toString()}`;
  const requestEnabled = family.requestEnabled !== false;

  return (
    <main className="landing min-h-screen px-5 pb-[calc(8rem+env(safe-area-inset-bottom))] sm:px-8 md:pb-12">
      <div className="mx-auto w-full max-w-6xl pt-6 sm:pt-10">
        <Link
          href="/invitaciones"
          className="inline-flex min-h-11 items-center text-xs font-semibold uppercase tracking-[0.16em] underline decoration-[var(--line)] underline-offset-8 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)]"
        >
          <span aria-hidden="true" className="mr-3 text-base">←</span>
          Todos los diseños
        </Link>

        <div className="mt-8 grid items-start gap-8 md:mt-12 md:grid-cols-[minmax(0,1.05fr)_minmax(20rem,0.95fr)] md:gap-14 lg:gap-20">
          <figure className="relative mx-auto aspect-[4/5] w-full max-w-[34rem] overflow-hidden bg-[var(--line)] md:mx-0 md:max-w-none">
            <Image
              src={selectedVariant.thumbnail}
              alt={selectedVariant.alt}
              fill
              priority
              sizes="(max-width: 767px) 100vw, (max-width: 1199px) 50vw, 560px"
              className="object-cover"
            />
            <figcaption className="absolute bottom-4 left-4 bg-[var(--ivory)]/95 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] sm:bottom-5 sm:left-5">
              Vista previa
            </figcaption>
          </figure>

          <div className="flex min-h-full flex-col">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--muted-warm)]">
              {family.eventType}
            </p>
            <h1 className="mt-4 max-w-xl text-4xl font-medium leading-[0.98] tracking-[-0.045em] sm:text-6xl lg:text-7xl">
              {designCode(family)}<span className="sr-only">: {family.name}</span>
            </h1>
            <p aria-hidden="true" className="mt-3 text-lg text-[var(--muted-warm)] sm:text-xl">
              {family.name}
              {family.variants.length > 1 && <> · {variantCode(family, selectedVariant.slug)} {selectedVariant.name}</>}
            </p>
            <p className="mt-6 max-w-xl text-base leading-7 text-[var(--muted-warm)] sm:text-lg sm:leading-8">
              {family.description}
            </p>

            <p className="mt-7 max-w-lg border-l-2 border-[var(--ink)] pl-4 text-sm leading-6 text-[var(--muted-warm)]">
              {requestEnabled
                ? "Las opciones para personalizar este diseño se confirman al solicitar tu invitación."
                : `La demo ya está disponible. Las solicitudes para ${family.eventType} todavía no están habilitadas; estamos preparando ese flujo.`}
            </p>

            <div className="mt-9 hidden flex-col gap-3 sm:flex-row md:flex">
              <a
                href={family.demoRoute}
                className="inline-flex min-h-12 items-center justify-center border border-[var(--ink)] px-5 text-center text-xs font-semibold uppercase tracking-[0.14em] transition-colors hover:bg-[var(--ink)] hover:text-[var(--ivory)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] motion-reduce:transition-none"
              >
                Ver demo completa
              </a>
              {requestEnabled && (
                <Link
                  href={requestHref}
                  className="inline-flex min-h-12 items-center justify-center border border-[var(--ink)] bg-[var(--ink)] px-5 text-center text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ivory)] transition-colors hover:bg-transparent hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] motion-reduce:transition-none"
                >
                  Elegir este diseño
                </Link>
              )}
            </div>
          </div>
        </div>

        <nav aria-label="Acciones del diseño" className={`fixed inset-x-0 bottom-[var(--consent-space,0px)] z-10 grid ${requestEnabled ? "grid-cols-2" : "grid-cols-1"} gap-2 border-t border-[var(--line)] bg-[var(--ivory)]/95 px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur md:hidden`}>
          <a
            href={family.demoRoute}
            className="inline-flex min-h-12 items-center justify-center border border-[var(--ink)] px-3 text-center text-[10px] font-semibold uppercase tracking-[0.12em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
          >
            Ver demo completa
          </a>
          {requestEnabled && (
            <Link
              href={requestHref}
              className="inline-flex min-h-12 items-center justify-center border border-[var(--ink)] bg-[var(--ink)] px-3 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ivory)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
            >
              Elegir este diseño
            </Link>
          )}
        </nav>
      </div>
    </main>
  );
}
