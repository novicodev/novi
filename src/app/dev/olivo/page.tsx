import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { weddingSamples } from "@/invitations/kit/scenes/weddingSamples";
import Invitation from "@/invitations/templates/olivo/v1/Invitation";

export const metadata: Metadata = { title: "Olivo · revisión de diseño", robots: { index: false, follow: false } };

/** Design review with invented data: in local development and in the preview of a pull request, never in production. */
export default async function Page({ searchParams }: { searchParams: Promise<{ caso?: string }> }) {
  if (process.env.NODE_ENV !== "development" && process.env.VERCEL_ENV !== "preview") notFound();
  const { caso = "normal" } = await searchParams;
  return <Invitation data={Object.hasOwn(weddingSamples, caso) ? weddingSamples[caso] : weddingSamples.normal} />;
}
