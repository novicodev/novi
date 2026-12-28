import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { samples } from "@/invitations/kit/scenes/samples";
import Invitation from "@/invitations/templates/medianoche/v1/Invitation";

export const metadata: Metadata = { title: "El baile de medianoche · revisión de diseño", robots: { index: false, follow: false } };

/** Design review with invented data: in local development and in the preview of a pull request, never in production. */
export default async function Page({ searchParams }: { searchParams: Promise<{ caso?: string }> }) {
  if (process.env.NODE_ENV !== "development" && process.env.VERCEL_ENV !== "preview") notFound();
  const { caso = "normal" } = await searchParams, data = Object.hasOwn(samples, caso) ? samples[caso] : samples.normal;
  const event = { ...data.publicFacts.event, name: `Los XV de ${data.content.hero.protagonist}` };
  const assets = caso === "minimo" ? data.assets : [{ role: "hero", src: "/invitation-releases/medianoche/v1/foto.webp", alt: "Quinceañera ficticia" }];
  return <Invitation data={{ ...data, publicFacts: { event }, assets }} />;
}
