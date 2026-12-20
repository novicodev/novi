import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Wordmark } from "@/components/landing/Wordmark";
import { availablePortfolioDemos, designCode, previewPortfolioDemos } from "@/lib/portfolio/catalog";
import { buildContactWhatsAppUrl } from "@/lib/commercial/requestHandoff";
import { catalogEventCategories, filterCatalogFamilies, parseCatalogEventType, visibleCatalogCategories } from "@/lib/portfolio/catalogFilters";
import { configurationParams, type ConfigurationQuery } from "@/lib/commercial/configuration";

export const metadata: Metadata = {
  title: "Diseños de invitación — Novi",
  description: "Explora demos de invitaciones digitales Novi y elige un diseño para tu evento.",
  openGraph: {
    title: "Diseños de invitación — Novi",
    description: "Explora demos de invitaciones digitales Novi y elige un diseño para tu evento.",
    locale: "es_ES",
    type: "website",
  },
};

export default async function PortfolioPage({ searchParams }: { searchParams?: Promise<ConfigurationQuery> } = {}) {
  const query = searchParams ? await searchParams : {};
  const eventType = parseCatalogEventType(query.evento);
  const categories = visibleCatalogCategories([...availablePortfolioDemos, ...previewPortfolioDemos]);
  const available = filterCatalogFamilies(availablePortfolioDemos, eventType);
  const previews = filterCatalogFamilies(previewPortfolioDemos, eventType);
  const whatsappUrl = buildContactWhatsAppUrl(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);
  const selectedLabel = catalogEventCategories.find(({ id }) => id === eventType)?.label ?? "Todos";
  return (
    <main className="landing min-h-screen">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-6 sm:px-8 sm:py-8">
        <Link href="/" aria-label="Ir al inicio de Novi" className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)]">
          <Wordmark />
        </Link>
        <nav aria-label="Navegación principal" className="flex items-center gap-4 sm:gap-7">
          <Link href="/" className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)]">Inicio</Link>
          <Link href="/#preguntas" className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)]">FAQ</Link>
          {whatsappUrl && <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--ink)] px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)]">WhatsApp<span className="sr-only"> (abre en otra pestaña)</span></a>}
        </nav>
      </header>

      <section className="mx-auto w-full max-w-6xl px-5 pb-12 pt-10 sm:px-8 sm:pb-16 sm:pt-16">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--muted-warm)]">
          Invitaciones Novi
        </p>
        <h1 className="mt-5 max-w-4xl text-4xl font-medium leading-[0.98] tracking-[-0.04em] sm:text-6xl lg:text-7xl">
          Elige el diseño que más te guste.
        </h1>
        <p className="mt-6 max-w-2xl text-base leading-7 text-[var(--muted-warm)] sm:text-lg">
          Mira cada demo y elige la que más te guste. Adaptamos la paleta de colores, los datos, las fotos y los textos para tu celebración.
        </p>
      </section>

      <section aria-label="Catálogo de diseños" className="mx-auto w-full max-w-6xl px-5 pb-20 sm:px-8 sm:pb-28">
        <nav aria-label="Filtrar por celebración" className="mb-10 flex flex-wrap gap-2 sm:mb-14">
          {[{ id: undefined, label: "Todos" }, ...categories].map(({ id, label }) => (
            <Link
              key={id ?? "all"}
              href={id ? `/invitaciones?evento=${id}` : "/invitaciones"}
              aria-current={eventType === id ? "page" : undefined}
              scroll={false}
              className={`inline-flex min-h-11 items-center justify-center border border-[var(--ink)] px-4 py-2 text-sm transition-colors hover:bg-[var(--ink)] hover:text-[var(--ivory)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)] motion-reduce:transition-none ${eventType === id ? "bg-[var(--ink)] text-[var(--ivory)]" : "text-[var(--ink)]"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <p role="status" className="mb-6 text-sm text-[var(--muted-warm)]">
          {selectedLabel}: {available.length + previews.length} {(available.length + previews.length) === 1 ? "diseño" : "diseños"}
        </p>
        {available.length + previews.length === 0 && (
          <p className="py-8 text-lg">Todavía no hay diseños disponibles para esta celebración. Puedes explorar todos los diseños.</p>
        )}
        <div className="grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:gap-y-20">
          {available.map((family, index) => (
            <article key={family.slug} className="group">
              <div className="relative aspect-[4/5] overflow-hidden bg-[var(--line)]">
                <Image
                  src={family.thumbnail}
                  alt={family.alt}
                  fill
                  sizes="(max-width: 639px) 100vw, (max-width: 1199px) 50vw, 544px"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.015] motion-reduce:transition-none"
                  priority={index < 2}
                />
              </div>

              <div className="border-t border-[var(--ink)] pt-5">
                <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted-warm)]">
                  {family.eventType}
                </p>
                <h2 className="mt-2 text-3xl font-medium tracking-[-0.035em] sm:text-4xl">
                  {designCode(family)}<span className="sr-only">: {family.name}</span>
                </h2>
                <p aria-hidden="true" className="mt-1 text-base text-[var(--muted-warm)]">{family.name}</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href={family.demoRoute}
                    className="inline-flex min-h-12 items-center justify-center border border-[var(--ink)] bg-[var(--ink)] px-5 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ivory)] transition-colors hover:bg-transparent hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] motion-reduce:transition-none"
                  >
                    Ver demo<span className="sr-only">: {family.name}</span>
                  </a>
                  {family.requestEnabled !== false && <Link
                    href={`/invitaciones/${family.slug}/configurar?${configurationParams(family.primaryVariant, [], eventType && family.requestEventTypes.includes(eventType) ? eventType : family.requestEventTypes.length === 1 ? family.requestEventTypes[0] : undefined)}`}
                    className="inline-flex min-h-12 items-center justify-center border border-[var(--ink)] px-5 text-xs font-semibold uppercase tracking-[0.16em] transition-colors hover:bg-[var(--ink)] hover:text-[var(--ivory)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] motion-reduce:transition-none"
                  >
                    Elegir diseño<span className="sr-only">: {family.name}</span>
                  </Link>}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {previews.length > 0 && (
        <section aria-labelledby="disenos-en-preparacion" className="mx-auto w-full max-w-6xl border-t border-[var(--line)] px-5 py-16 sm:px-8 sm:py-20">
          <div className="grid gap-8 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:items-end md:gap-16">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--muted-warm)]">
                En preparación
              </p>
              <h2 id="disenos-en-preparacion" className="mt-4 max-w-md text-3xl font-medium leading-[1.02] tracking-[-0.035em] sm:text-4xl">
                Un nuevo diseño para Primera Comunión.
              </h2>
            </div>
            <p className="max-w-xl text-sm leading-6 text-[var(--muted-warm)] sm:text-base sm:leading-7">
              La demo ya está disponible. Las solicitudes para Primera Comunión todavía no están habilitadas; estamos preparando ese flujo con el mismo cuidado.
            </p>
          </div>

          <div className="mt-10 grid gap-8 sm:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] sm:items-center lg:mt-14">
            {previews.map((family) => (
              <div key={family.slug} className="contents">
                <div className="relative aspect-[4/5] overflow-hidden bg-[var(--line)]">
                  <Image
                    src={family.thumbnail}
                    alt={family.alt}
                    fill
                    sizes="(max-width: 639px) 100vw, 340px"
                    className="object-cover"
                  />
                </div>
                <div className="border-t border-[var(--ink)] pt-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted-warm)]">
                      {family.eventType}
                    </p>
                    <span className="border border-[var(--line)] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-warm)]">
                      Demo
                    </span>
                  </div>
                  <h3 className="mt-2 text-3xl font-medium tracking-[-0.035em] sm:text-4xl">
                    {designCode(family)}<span className="sr-only">: {family.name}</span>
                  </h3>
                  <p aria-hidden="true" className="mt-1 text-base text-[var(--muted-warm)]">{family.name}</p>
                  <p className="mt-4 max-w-lg text-sm leading-6 text-[var(--muted-warm)] sm:text-base">
                    {family.description}
                  </p>
                  <p className="mt-4 max-w-lg text-sm leading-6 text-[var(--muted-warm)]">
                    Solicitudes disponibles próximamente.
                  </p>
                  <a
                    href={family.demoRoute}
                    className="mt-6 inline-flex min-h-12 items-center justify-center border border-[var(--ink)] px-5 text-xs font-semibold uppercase tracking-[0.16em] transition-colors hover:bg-[var(--ink)] hover:text-[var(--ivory)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] motion-reduce:transition-none"
                  >
                    Ver demo<span className="sr-only">: {family.name}</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
