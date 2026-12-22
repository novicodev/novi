import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Invitation from "@/invitations/templates/cuento-de-hadas/v1/Invitation";
import { cuentoAbundantFixture, cuentoFixture, provisionalArtwork } from "@/invitations/templates/cuento-de-hadas/v1/fixtures";
import art from "./arte-provisional.webp";

export const metadata: Metadata = { title: "Cuento de hadas · revisión de diseño", robots: { index: false, follow: false } };

/** Design review only: the template is not registered, sold or reachable in production. */
export default async function Page({ searchParams }: { searchParams: Promise<{ fixture?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { fixture } = await searchParams;
  return <Invitation data={fixture === "abundante" ? cuentoAbundantFixture : cuentoFixture} artwork={provisionalArtwork(art.src)} />;
}
