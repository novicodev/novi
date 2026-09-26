import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPortfolioFamily, portfolioFamilySlugs } from "@/lib/portfolio/catalog";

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
    title: `${family.name} — Novi`,
    description: family.description,
    alternates: { canonical: family.familyRoute },
    openGraph: {
      title: `${family.name} — Invitación digital Novi`,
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
  const requestHref = `/request?${requestParams.toString()}`;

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
              Vista previa · {selectedVariant.name}
            </figcaption>
          </figure>

          <div className="flex min-h-full flex-col">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--muted-warm)]">
              {family.eventType}
            </p>
            <h1 className="mt-4 max-w-xl text-4xl font-medium leading-[0.98] tracking-[-0.045em] sm:text-6xl lg:text-7xl">
              {family.name}
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-[var(--muted-warm)] sm:text-lg sm:leading-8">
              {family.description}
            </p>

            <ul aria-label="Estilo del diseño" className="mt-6 flex flex-wrap gap-2">
              {family.tags.map((tag) => (
                <li
                  key={tag}
                  className="border border-[var(--line)] px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] sm:text-xs"
                >
                  {tag}
                </li>
              ))}
            </ul>

            <section aria-labelledby="selected-variant-heading" className="mt-9 border-t border-[var(--line)] pt-5">
              <p id="selected-variant-heading" className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted-warm)]">
                Variante seleccionada
              </p>
              <p className="mt-2 text-lg font-medium">{selectedVariant.name}</p>
              {family.variants.length > 1 && (
                <div className="mt-5">
                  <p id="variant-options-heading" className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted-warm)]">
                    Acabados disponibles
                  </p>
                  <nav aria-labelledby="variant-options-heading" className="mt-3 flex flex-wrap gap-3">
                    {family.variants.map((variant) => {
                      const isSelected = variant.slug === selectedVariant.slug;
                      return (
                        <Link
                          key={variant.slug}
                          href={`${family.familyRoute}?variant=${variant.slug}`}
                          aria-current={isSelected ? "page" : undefined}
                          aria-label={`${variant.name}${isSelected ? ", seleccionado" : ""}`}
                          className="group flex w-[5.5rem] flex-col gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)]"
                        >
                          <span className={`relative block aspect-[4/5] w-full overflow-hidden border ${isSelected ? "border-[var(--ink)] ring-2 ring-[var(--ink)] ring-offset-2" : "border-[var(--line)]"}`}>
                            <Image
                              src={variant.thumbnail}
                              alt=""
                              fill
                              sizes="88px"
                              className="object-cover transition-transform group-hover:scale-105 motion-reduce:transition-none"
                            />
                          </span>
                          <span className="text-[10px] font-semibold leading-4">{variant.name}</span>
                        </Link>
                      );
                    })}
                  </nav>
                  <p className="mt-3 max-w-md text-xs leading-5 text-[var(--muted-warm)]">
                    Cada miniatura muestra un acabado visual de esta familia. La demo completa conserva su diseño principal.
                  </p>
                </div>
              )}
            </section>

            <p className="mt-7 max-w-lg border-l-2 border-[var(--ink)] pl-4 text-sm leading-6 text-[var(--muted-warm)]">
              El diseño base es independiente del paquete. Las opciones funcionales disponibles se confirman durante el flujo comercial.
            </p>

            <div className="mt-9 hidden flex-col gap-3 sm:flex-row md:flex">
              <a
                href={family.demoRoute}
                className="inline-flex min-h-12 items-center justify-center border border-[var(--ink)] px-5 text-center text-xs font-semibold uppercase tracking-[0.14em] transition-colors hover:bg-[var(--ink)] hover:text-[var(--ivory)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] motion-reduce:transition-none"
              >
                Ver demo completa
              </a>
              <Link
                href={requestHref}
                className="inline-flex min-h-12 items-center justify-center border border-[var(--ink)] bg-[var(--ink)] px-5 text-center text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ivory)] transition-colors hover:bg-transparent hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] motion-reduce:transition-none"
              >
                Elegir este diseño
              </Link>
            </div>
          </div>
        </div>

        <nav aria-label="Acciones del diseño" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-2 gap-2 border-t border-[var(--line)] bg-[var(--ivory)]/95 px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur md:hidden">
          <a
            href={family.demoRoute}
            className="inline-flex min-h-12 items-center justify-center border border-[var(--ink)] px-3 text-center text-[10px] font-semibold uppercase tracking-[0.12em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
          >
            Ver demo completa
          </a>
          <Link
            href={requestHref}
            className="inline-flex min-h-12 items-center justify-center border border-[var(--ink)] bg-[var(--ink)] px-3 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ivory)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
          >
            Elegir este diseño
          </Link>
        </nav>
      </div>
    </main>
  );
}
