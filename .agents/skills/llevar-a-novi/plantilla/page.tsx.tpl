import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Invitation from "@/invitations/templates/__slug__/v1/Invitation";
import { samples } from "@/invitations/templates/__slug__/v1/samples";

export const metadata: Metadata = { title: "__Nombre__ · revisión de diseño", robots: { index: false, follow: false } };

/** Design review with invented data: in local development and in the preview of a pull request, never in production. */
export default async function Page({ searchParams }: { searchParams: Promise<{ caso?: string }> }) {
  if (process.env.NODE_ENV !== "development" && process.env.VERCEL_ENV !== "preview") notFound();
  const { caso = "normal" } = await searchParams, data = Object.hasOwn(samples, caso) ? samples[caso] : samples.normal;
  return <Invitation data={__photo__} />;
}
