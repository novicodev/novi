import Invitation from "@/invitations/templates/zapatilla-de-cristal/v1/Invitation";
import { DemoFrame } from "../../DemoFrame";
import { xvDemoData, xvDemoMetadata } from "../../xvDemo";

const name = "Zapatilla de cristal";
export const metadata = xvDemoMetadata({ slug: "zapatilla-de-cristal", name, description: "Una invitación de XV en una noche de cuento, con carroza, castillo y vestido azul." });

export default function Demo() {
  return <DemoFrame name={name} eventType="XV años" requestHref="/request?design=zapatilla-de-cristal" fullCover>
    <Invitation data={xvDemoData("/invitation-releases/zapatilla-de-cristal/v1/foto.webp")} />
  </DemoFrame>;
}
