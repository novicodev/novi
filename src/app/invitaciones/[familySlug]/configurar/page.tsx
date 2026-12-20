import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readConfiguration, type ConfigurationQuery } from "@/lib/commercial/configuration";
import { designLabel } from "@/lib/portfolio/catalog";
import { ConfigureInvitation } from "./ConfigureInvitation";

export const metadata = { title: "Configura tu invitación — Novi" };

export default async function ConfigurationPage({ params, searchParams }: {
  params: Promise<{ familySlug: string }>; searchParams: Promise<ConfigurationQuery>;
}) {
  const [{ familySlug }, query] = await Promise.all([params, searchParams]);
  const selection = readConfiguration(familySlug, query);
  if (!selection) notFound();
  return <main className="landing min-h-screen px-4 py-8 sm:px-8 sm:py-12">
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <Link href="/invitaciones" className="text-sm">← Ver diseños</Link>
      <header className="flex flex-col gap-3"><p className="text-sm uppercase tracking-widest">Tu invitación</p><h1 className="text-4xl font-medium sm:text-5xl">Configura {designLabel(selection.family)}</h1><p>Elige los detalles que quieres añadir a tu invitación.</p></header>
      <div className="grid gap-8 sm:grid-cols-[220px_1fr]">
        <Image src={selection.variant.thumbnail} alt={selection.variant.alt} width={390} height={844} className="mx-auto max-h-72 w-auto rounded-xl object-cover sm:max-h-96" />
        <ConfigureInvitation familySlug={familySlug} variantSlug={selection.variant.slug} eventType={selection.eventType} initialAddons={selection.addons} />
      </div>
    </div>
  </main>;
}
