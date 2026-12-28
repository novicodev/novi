import Invitation from "@/invitations/templates/vitral/v1/Invitation";
import { DemoFrame } from "../../DemoFrame";
import { xvDemoData, xvDemoMetadata } from "../../xvDemo";

const name = "Vitral";
export const metadata = xvDemoMetadata({ slug: "vitral", name, description: "Una invitación de XV hecha de vidrio de color, que se ilumina mientras bajas." });

export default function Demo() {
  return <DemoFrame name={name} eventType="XV años" requestHref="/request?design=vitral" fullCover>
    <Invitation data={xvDemoData("/invitation-releases/vitral/v1/foto.webp")} />
  </DemoFrame>;
}
