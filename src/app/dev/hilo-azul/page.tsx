import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Invitation from "@/invitations/templates/hilo-azul/v1/Invitation";
import { hiloAbundantFixture, hiloFixture, hiloReducedFixture } from "@/invitations/templates/hilo-azul/v1/fixtures";

export const metadata: Metadata = { title: "Hilo azul · revisión de diseño", robots: { index: false, follow: false } };

const fixtures: Record<string, typeof hiloFixture> = { abundante: hiloAbundantFixture, minima: hiloReducedFixture };

/** Design review with fictional data: in local development and in the preview of a pull request, never in production. */
export default async function Page({ searchParams }: { searchParams: Promise<{ fixture?: string }> }) {
  if (process.env.NODE_ENV !== "development" && process.env.VERCEL_ENV !== "preview") notFound();
  const { fixture = "" } = await searchParams;
  return <Invitation data={fixtures[fixture] ?? hiloFixture} />;
}
