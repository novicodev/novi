import Invitation from "@/invitations/templates/noche-encantada/v1/Invitation";
import { DemoFrame } from "../../DemoFrame";
import { xvDemoData, xvDemoMetadata } from "../../xvDemo";

const name = "Noche encantada";
export const metadata = xvDemoMetadata({ slug: "noche-encantada", name, description: "Una invitación de XV en una noche de cuento, con carroza, castillo y vestido azul." });

export default function Demo() {
  return <DemoFrame name={name} eventType="XV años" requestHref="/request?design=noche-encantada" fullCover>
    <Invitation data={xvDemoData("/invitation-releases/noche-encantada/v1/foto.webp")} />
  </DemoFrame>;
}
