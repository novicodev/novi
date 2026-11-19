import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Invitation from "@/invitations/templates/xv-cinematic/v1/Invitation";
import { cinematicFixture } from "@/invitations/templates/xv-cinematic/v1/fixtures";

export const metadata: Metadata = {
  title: "Alma · Un capítulo que florece | Novi Cinematic",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ fixture?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { fixture } = await searchParams;
  // Named review cases only; no persisted settings or arbitrary event input.
  const data = fixture === "no-cover" ? { ...cinematicFixture, cover: null, gallery: [] }
    : fixture === "single-photo" ? { ...cinematicFixture, gallery: cinematicFixture.gallery.slice(0, 1) }
      : fixture === "alternate-date" ? { ...cinematicFixture, startsAt: "2028-02-20T01:30:00Z", moments: cinematicFixture.moments.map((moment, index) => ({ ...moment, startsAt: index === 0 ? "2028-02-18T16:15:00-05:00" : "2028-02-19T20:30:00-05:00" })) }
        : cinematicFixture;
  return <>
    <link rel="preload" href="/invitation-releases/rosa-ceremonial/v1/fonts/cormorantgaramond.ttf" as="font" type="font/ttf" crossOrigin="anonymous" />
    <Invitation data={data} />
  </>;
}
