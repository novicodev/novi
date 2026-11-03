import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buildRequestQuote } from "@/lib/commercial/quote";
import { readConfiguration, configurationParams, type ConfigurationQuery } from "@/lib/commercial/configuration";
import { RequestForm } from "./RequestForm";

export const metadata: Metadata = { title: "Solicita tu invitación — Novi" };

export default async function RequestPage({ searchParams }: { searchParams?: Promise<ConfigurationQuery> }) {
  const query = searchParams ? await searchParams : {};
  const familySlug = typeof query.family === "string" ? query.family : typeof query.design === "string" ? query.design : "";
  const selection = readConfiguration(familySlug, query);
  if (!selection) redirect("/invitaciones");
  const configureHref = `/invitaciones/${selection.family.slug}/configurar?${configurationParams(selection.variant.slug, selection.addons, selection.eventType)}`;
  if (query.configured !== "1" || !selection.validAddons) redirect(configureHref);
  return <main className="landing min-h-screen px-4 py-8 sm:px-8 sm:py-12"><div className="mx-auto flex max-w-3xl flex-col gap-8">
    <Link href="/invitaciones" className="text-sm">← Ver diseños</Link>
    <header className="flex flex-col gap-3"><h1 className="text-4xl font-medium">Solicita tu invitación</h1><p>Cuéntanos lo esencial para revisar tu solicitud.</p></header>
    <section aria-label="Tu selección" className="flex gap-5 rounded-xl border border-[var(--line)] p-4">
      <Image src={selection.variant.thumbnail} alt={selection.variant.alt} width={90} height={160} className="h-40 w-24 rounded-lg object-cover" />
      <div className="flex min-w-0 flex-1 flex-col gap-3"><h2 className="text-xl font-medium">{selection.family.name}</h2>
        <p className="text-sm text-muted-foreground">{selection.variant.name}</p>
      </div>
    </section>
    <div className="novi-onboarding rounded-xl border border-border bg-card p-5 sm:p-8"><RequestForm initialQuote={buildRequestQuote(selection.family.slug, selection.variant.slug, selection.addons)} selectedDesign={{ familySlug: selection.family.slug, variantSlug: selection.variant.slug }} selectedAddons={selection.addons} selectedEventType={selection.eventType as "boda" | "xv" | "cumpleanos" | "otro" | "first-communion" | undefined} /></div>
  </div></main>;
}
