import type { Metadata } from "next";
import Invitation from "@/invitations/templates/cuento-de-hadas/v1/Invitation";
import { cuentoFixture } from "@/invitations/templates/cuento-de-hadas/v1/fixtures";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { designPicture } from "@/lib/shareMetadata";
import { DemoFrame } from "../../DemoFrame";

const title = "Cuento de hadas — Demo de XV años — Novi";
const description = "Demo del diseño Cuento de hadas para XV años: un castillo que se abre al bajar y una tarde que termina de noche.";

export const metadata: Metadata = { title, description, openGraph: { title, description, siteName: "Novi", locale: "es_CO", type: "website", images: [designPicture(getPortfolioFamily("cuento-de-hadas")!)] } };

export default function CuentoDeHadasDemoPage() {
  return (
    <DemoFrame name="Cuento de hadas" eventType="XV años" requestHref="/request?design=cuento-de-hadas">
      <Invitation data={cuentoFixture} />
    </DemoFrame>
  );
}
