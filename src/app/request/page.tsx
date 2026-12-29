import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buildRequestQuote } from "@/lib/commercial/quote";
import { readConfiguration, configurationParams, type ConfigurationQuery } from "@/lib/commercial/configuration";
import { catalogHref } from "@/lib/portfolio/catalogFilters";
import { CoverLayout, DesignCover, FormShell } from "@/components/onboarding/FormShell";
import { OnboardingTitle } from "@/components/onboarding/onboarding-primitives";
import { RequestForm } from "./RequestForm";

export const metadata: Metadata = { title: "Solicita tu invitación — Novi" };

export default async function RequestPage({ searchParams }: { searchParams?: Promise<ConfigurationQuery> }) {
  const query = searchParams ? await searchParams : {};
  const familySlug = typeof query.family === "string" ? query.family : typeof query.design === "string" ? query.design : "";
  const selection = readConfiguration(familySlug, query);
  if (!selection) redirect("/invitaciones");
  const configureHref = `/invitaciones/${selection.family.slug}/configurar?${configurationParams(selection.variant.slug, selection.addons, selection.eventType)}`;
  if (query.configured !== "1" || !selection.validAddons) redirect(configureHref);
  return <FormShell aside={<Link href={catalogHref(selection.family.catalogEventType)} className="onboarding-link">Ver diseños</Link>}>
    <CoverLayout cover={<DesignCover aria-label="Tu selección" design={{ name: selection.family.name, thumbnail: selection.variant.thumbnail, alt: selection.variant.alt }} />}>
      <div className="flex flex-col gap-8">
        <OnboardingTitle lead="Solicita tu" accent="invitación" description="Cuéntanos lo esencial para revisar tu solicitud." />
        <RequestForm initialQuote={buildRequestQuote(selection.family.slug, selection.variant.slug, selection.addons)} selectedDesign={{ familySlug: selection.family.slug, variantSlug: selection.variant.slug }} selectedAddons={selection.addons} selectedEventType={selection.eventType as "boda" | "xv" | "cumpleanos" | "otro" | "first-communion" | undefined} />
      </div>
    </CoverLayout>
  </FormShell>;
}
