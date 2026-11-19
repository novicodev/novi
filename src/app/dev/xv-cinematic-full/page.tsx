import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Invitation from "@/invitations/templates/xv-cinematic/v1/Invitation";
import { cinematicFixture } from "@/invitations/templates/xv-cinematic/v1/fixtures";

export const metadata: Metadata = {
  title: "Alma · Un capítulo que florece | Novi Cinematic",
  robots: { index: false, follow: false },
};

export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <>
    <link rel="preload" href="/invitation-releases/rosa-ceremonial/v1/fonts/cormorantgaramond.ttf" as="font" type="font/ttf" crossOrigin="anonymous" />
    <Invitation data={cinematicFixture} />
  </>;
}
