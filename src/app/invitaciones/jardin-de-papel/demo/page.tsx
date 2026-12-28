import Invitation from "@/invitations/templates/jardin-de-papel/v1/Invitation";
import { DemoFrame } from "../../DemoFrame";
import { xvDemoData, xvDemoMetadata } from "../../xvDemo";

const name = "Jardín de papel";
export const metadata = xvDemoMetadata({ slug: "jardin-de-papel", name, description: "Una invitación de XV que se recorre como un jardín de papel recortado." });

export default function Demo() {
  return <DemoFrame name={name} eventType="XV años" requestHref="/request?design=jardin-de-papel" fullCover>
    <Invitation data={xvDemoData("/invitation-releases/jardin-de-papel/v1/foto.webp")} />
  </DemoFrame>;
}
