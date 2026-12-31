import type { Metadata } from "next";
import { weddingDemo } from "@/invitations/kit/scenes/weddingSamples";
import Invitation from "@/invitations/templates/olivo/v1/Invitation";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { catalogHref } from "@/lib/portfolio/catalogFilters";
import { designPicture } from "@/lib/shareMetadata";
import { DemoFrame } from "../../DemoFrame";

const name = "Olivo", url = "https://invitanovi.com/invitaciones/olivo/demo";
const description = "Una invitación de boda en papel, con ramas de olivo y la luz de una ventana.";

export const metadata: Metadata = {
  title: `${name} · Boda de Elena y Tomás`,
  description: `${description} Demostración Novi con datos ficticios.`,
  alternates: { canonical: url },
  openGraph: { title: `${name} · Demostración Novi`, description, siteName: "Novi", type: "website", locale: "es_CO", url, images: [designPicture(getPortfolioFamily("olivo")!)] },
};

export default function Demo() {
  return <DemoFrame name={name} eventType="Bodas" catalogHref={catalogHref("boda")} requestHref="/request?design=olivo" fullCover>
    <Invitation data={weddingDemo} />
  </DemoFrame>;
}
