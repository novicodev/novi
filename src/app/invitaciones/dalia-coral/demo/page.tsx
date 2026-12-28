import Invitation from "@/invitations/templates/dalia-coral/v1/Invitation";
import { DemoFrame } from "../../DemoFrame";
import { xvDemoData, xvDemoMetadata } from "../../xvDemo";

const name = "Dalia coral";
export const metadata = xvDemoMetadata({ slug: "dalia-coral", name, description: "Una invitación de XV con una dalia coral que te acompaña de principio a fin." });

export default function Demo() {
  return <DemoFrame name={name} eventType="XV años" requestHref="/request?design=dalia-coral" fullCover>
    <Invitation data={xvDemoData("/invitation-releases/dalia-coral/v1/foto.webp")} />
  </DemoFrame>;
}
