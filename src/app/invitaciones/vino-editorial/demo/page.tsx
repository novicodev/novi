import type { Metadata } from "next";
import Invitation from "@/invitations/templates/vino-editorial/v1/Invitation";
import { demo } from "@/invitations/templates/vino-editorial/v1/fixtures";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { designPicture } from "@/lib/shareMetadata";
import { DemoFrame } from "../../DemoFrame";

const canonical = "https://invitanovi.com/invitaciones/vino-editorial/demo";
const description = "Una invitación de XV con un moño de satén, rosas en acuarela y detalles de oro rosa.";
export const metadata: Metadata = {
  title: "Moño rosa · Mis XV · Alma",
  description: "Moño rosa: una invitación de XV con un moño de satén, rosas en acuarela y detalles de oro rosa. Demostración Novi con datos ficticios.",
  alternates: { canonical },
  openGraph: { title: "Moño rosa · Demostración Novi", description, siteName: "Novi", locale: "es_CO", type: "website", url: canonical, images: [designPicture(getPortfolioFamily("vino-editorial")!)] },
};

export default function Demo() {
  return <DemoFrame name="Moño rosa" eventType="XV años" requestHref="/request?design=vino-editorial">
    <Invitation data={demo} preview />
  </DemoFrame>;
}
