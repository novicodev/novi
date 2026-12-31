import Link from "next/link";
import { notFound } from "next/navigation";
import { readConfiguration, type ConfigurationQuery } from "@/lib/commercial/configuration";
import { designLabel } from "@/lib/portfolio/catalog";
import { catalogHref } from "@/lib/portfolio/catalogFilters";
import { CoverLayout, DesignCover, FormShell } from "@/components/onboarding/FormShell";
import { OnboardingTitle } from "@/components/onboarding/onboarding-primitives";
import { ConfigureInvitation } from "./ConfigureInvitation";

export const metadata = { title: "Configura tu invitación — Novi" };

export default async function ConfigurationPage({ params, searchParams }: {
  params: Promise<{ familySlug: string }>; searchParams: Promise<ConfigurationQuery>;
}) {
  const [{ familySlug }, query] = await Promise.all([params, searchParams]);
  const selection = readConfiguration(familySlug, query);
  if (!selection) notFound();
  return <FormShell aside={<Link href={catalogHref(selection.family.catalogEventType)} className="onboarding-link">Ver diseños</Link>}>
    <CoverLayout cover={<DesignCover design={{ name: designLabel(selection.family), thumbnail: selection.variant.thumbnail, alt: selection.variant.alt }} />}>
      <div className="flex flex-col gap-8">
        <OnboardingTitle lead="Configura tu" accent="invitación" description="Elige los detalles que quieres añadir." />
        <ConfigureInvitation familySlug={familySlug} variantSlug={selection.variant.slug} eventType={selection.eventType} initialAddons={selection.addons} />
      </div>
    </CoverLayout>
  </FormShell>;
}
