import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { samples } from "@/invitations/kit/scenes/samples";
import Invitation from "@/invitations/templates/zapatilla-de-cristal/v1/Invitation";

export const metadata: Metadata = { title: "Zapatilla de cristal · revisión de diseño", robots: { index: false, follow: false } };

/** Design review with invented data: in local development and in the preview of a pull request, never in production. */
export default async function Page({ searchParams }: { searchParams: Promise<{ caso?: string }> }) {
  if (process.env.NODE_ENV !== "development" && process.env.VERCEL_ENV !== "preview") notFound();
  const { caso = "normal" } = await searchParams, data = Object.hasOwn(samples, caso) ? samples[caso] : samples.normal;
  return <Invitation data={caso === "minimo" ? data : { ...data, assets: [...data.assets.filter(({ role }) => role !== "hero"), { role: "hero", src: "/invitation-releases/zapatilla-de-cristal/v1/foto.webp", alt: "Quinceañera ficticia" }] }} />;
}
