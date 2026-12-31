import type { HiloAzulData } from "@/invitations/templates/hilo-azul/v1/facts";
import { hiloAbundantFixture } from "@/invitations/templates/hilo-azul/v1/fixtures";
import Invitation from "@/invitations/templates/hilo-azul/v1/Invitation";
import { DemoFrame } from "../../DemoFrame";
import { xvDemoData, xvDemoMetadata } from "../../xvDemo";

const name = "Hilo azul";
export const metadata = xvDemoMetadata({ slug: "hilo-azul", name, description: "Una invitación de XV bordada con hilo rojo sobre tela, con tu foto impresa en azul." });

/** This design came before the shared XV data, so it keeps its own capabilities and photograph. */
const { content } = xvDemoData("", "Mi mamá dice que las cosas bonitas se hacen puntada a puntada. Llevo quince años en esta y quiero que la veas.");
const data: HiloAzulData = { ...hiloAbundantFixture, content, guest: null };

export default function Demo() {
  return <DemoFrame name={name} eventType="XV años" requestHref="/request?design=hilo-azul" fullCover>
    <Invitation data={data} />
  </DemoFrame>;
}
