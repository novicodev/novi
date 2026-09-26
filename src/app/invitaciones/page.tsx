import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Wordmark } from "@/components/landing/Wordmark";
import { portfolioFamilies } from "@/lib/portfolio/catalog";

export const metadata: Metadata = {
  title: "Diseños de invitación — Novi",
  description: "Explora diseños base de invitaciones digitales Novi y elige la dirección para tu evento.",
  openGraph: {
    title: "Diseños de invitación — Novi",
    description: "Explora diseños base de invitaciones digitales Novi y elige la dirección para tu evento.",
    locale: "es_ES",
    type: "website",
  },
};

export default function PortfolioPage() {
  return (
    <main className="landing min-h-screen">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-6 sm:px-8 sm:py-8">
        <Link href="/" aria-label="Ir al inicio de Novi" className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)]">
          <Wordmark />
        </Link>
        <Link
          href="/request"
          className="text-xs font-semibold uppercase tracking-[0.2em] underline decoration-[var(--line)] underline-offset-8 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)]"
        >
          Cuéntanos tu idea
        </Link>
      </header>

      <section className="mx-auto w-full max-w-6xl px-5 pb-12 pt-10 sm:px-8 sm:pb-16 sm:pt-16">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--muted-warm)]">
          Diseños base Novi
        </p>
        <h1 className="mt-5 max-w-4xl text-4xl font-medium leading-[0.98] tracking-[-0.04em] sm:text-6xl lg:text-7xl">
          Elige una dirección que ya funciona.
        </h1>
        <p className="mt-6 max-w-2xl text-base leading-7 text-[var(--muted-warm)] sm:text-lg">
          Personalizamos información, fotos, textos y colores compatibles. La dirección artística y la estructura del diseño se mantienen; los cambios de estructura se cotizan aparte.
        </p>
      </section>

      <section aria-label="Catálogo de diseños" className="mx-auto w-full max-w-6xl px-5 pb-20 sm:px-8 sm:pb-28">
        <div className="grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:gap-y-20">
          {portfolioFamilies.map((family, index) => (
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
                  {family.name}
                </h2>
                <p className="mt-3 line-clamp-2 max-w-xl text-sm leading-6 text-[var(--muted-warm)] sm:text-base">
                  {family.description}
                </p>
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em]">
                  {family.tags.slice(0, 3).join(" · ")}
                </p>
                {family.variants.length > 1 && (
                  <p className="mt-3 text-xs text-[var(--muted-warm)]">
                    {family.variants.length} estilos
                  </p>
                )}

                <div className="mt-6">
                  <Link
                    href={family.familyRoute}
                    className="inline-flex min-h-12 items-center justify-center border border-[var(--ink)] bg-[var(--ink)] px-5 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ivory)] transition-colors hover:bg-transparent hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] motion-reduce:transition-none"
                  >
                    Explorar diseño<span className="sr-only">: {family.name}</span>
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
