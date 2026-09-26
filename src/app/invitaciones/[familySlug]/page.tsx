import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPortfolioFamily, portfolioFamilySlugs } from "@/lib/portfolio/catalog";

type FamilyPageProps = { params: Promise<{ familySlug: string }> };

export function generateStaticParams() {
  return portfolioFamilySlugs.map((familySlug) => ({ familySlug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: FamilyPageProps): Promise<Metadata> {
  const family = getPortfolioFamily((await params).familySlug);
  if (!family) return {};
  return {
    title: `${family.name} — Novi`,
    description: family.description,
    alternates: { canonical: family.familyRoute },
  };
}

export default async function PortfolioFamilyPage({ params }: FamilyPageProps) {
  const family = getPortfolioFamily((await params).familySlug);
  if (!family) notFound();

  return (
    <main className="landing min-h-screen px-5 py-8 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <Link href="/invitaciones" className="text-xs font-semibold uppercase tracking-[0.16em]">
          ← Todos los diseños
        </Link>
        <section className="mt-20 border-t border-[var(--ink)] pt-8">
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted-warm)]">
            Diseño base Novi
          </p>
          <h1 className="mt-5 text-5xl font-medium tracking-[-0.04em] sm:text-7xl">
            {family.name}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-[var(--muted-warm)]">
            {family.description}
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            {family.readiness === "ready" && (
              <a href={family.demoRoute} className="border border-[var(--ink)] px-5 py-4 text-xs font-semibold uppercase tracking-[0.16em]">
                Ver demo completa
              </a>
            )}
            <Link href={{ pathname: "/request", query: { design: family.slug } }} className="border border-[var(--ink)] bg-[var(--ink)] px-5 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ivory)]">
              Quiero este diseño
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
