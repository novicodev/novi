import type { Metadata } from "next";
import { withSignature } from "@/invitations/kit/signature/signature";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { renderRuntimeConfig } from "@/invitations/runtime/renderRuntimeConfig";
import { compileLuz } from "@/invitations/templates/luz-de-gracia/v1/compile";
import { luzDeGraciaFixtureInput } from "@/invitations/templates/luz-de-gracia/v1/fixtures";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { designPicture } from "@/lib/shareMetadata";
import { DemoFrame } from "../../DemoFrame";

export const metadata: Metadata = {
  title: "Luz de Gracia — Demo de Primera Comunión — Novi",
  description: "Demo del diseño Luz de Gracia para Primera Comunión: marfil, olivo, oro antiguo y un arco ceremonial.",
  openGraph: {
    title: "Luz de Gracia — Demo de Primera Comunión — Novi",
    description: "Demo del diseño Luz de Gracia para Primera Comunión: marfil, olivo, oro antiguo y un arco ceremonial.",
    siteName: "Novi",
    locale: "es_CO",
    type: "website",
    images: [designPicture(getPortfolioFamily("luz-de-gracia")!)],
  },
};

export default async function LuzDeGraciaDemoPage() {
  const compiled = compileLuz(luzDeGraciaFixtureInput());
  if (!compiled.ok) {
    throw new Error(compiled.errors.map((error) => error.message).join(" "));
  }
  const data = renderRuntimeConfig({ config: withSignature(compiled.data, true), assets: [] });

  return (
    <DemoFrame name="Luz de Gracia" eventType="Primera Comunión">
      <InvitationRuntime data={data} />
    </DemoFrame>
  );
}
