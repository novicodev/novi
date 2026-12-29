import { samples } from "@/invitations/kit/scenes/samples";
import { weddingSamples } from "@/invitations/kit/scenes/weddingSamples";
import Vitral from "@/invitations/templates/vitral/v1/Invitation";
import Dalia from "@/invitations/templates/dalia-coral/v1/Invitation";
import Jardin from "@/invitations/templates/jardin-de-papel/v1/Invitation";
import Olivo from "@/invitations/templates/olivo/v1/Invitation";
import Hilo from "@/invitations/templates/hilo-azul/v1/Invitation";
import { hiloFixture } from "@/invitations/templates/hilo-azul/v1/fixtures";
import Cuento from "@/invitations/templates/cuento-de-hadas/v1/Invitation";
import { cuentoFixture } from "@/invitations/templates/cuento-de-hadas/v1/fixtures";
import Vino from "@/invitations/templates/vino-editorial/v1/Invitation";
import { demo } from "@/invitations/templates/vino-editorial/v1/fixtures";
import Rosa from "@/invitations/templates/rosa-ceremonial/v1/Invitation";
import { projectRosa } from "@/invitations/templates/rosa-ceremonial/v1/project";
import { compileRosa } from "@/invitations/templates/rosa-ceremonial/v1/compile";
import { rosaFixtureInput } from "@/invitations/templates/rosa-ceremonial/v1/fixtures";
import Romantico from "@/invitations/templates/xv-romantico/v1/Invitation";
import { projectXvRomantico } from "@/invitations/templates/xv-romantico/v1/project";
import { compileXvRomantico } from "@/invitations/templates/xv-romantico/v1/compile";
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import Luz from "@/invitations/templates/luz-de-gracia/v1/Invitation";
import { projectLuz } from "@/invitations/templates/luz-de-gracia/v1/project";
import { compileLuz } from "@/invitations/templates/luz-de-gracia/v1/compile";
import { luzDeGraciaFixtureInput } from "@/invitations/templates/luz-de-gracia/v1/fixtures";

/* eslint-disable @typescript-eslint/no-explicit-any */
const hero = (slug: string) => ({ role: "hero", src: `/invitation-releases/${slug}/v1/foto.webp`, alt: "Quinceañera ficticia" });
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { diseno = "vitral", nombre = "", trato = "", canal = "novi", vieja } = await searchParams;
  const guest = nombre ? { name: nombre, treatment: trato || null } : null;
  const change = (data: any, photo?: any): any => {
    const capabilities = { ...data.capabilities, guestPersonalization: { payload: { source: "invitation-token" }, fallback: "omit" } };
    if (canal === "novi") { delete capabilities.whatsappRsvp; capabilities.noviRsvp = { payload: { version: 1, source: "invitation-token", ...(vieja ? {} : { greeting: true }) }, fallback: "generic" }; }
    return { ...data, capabilities, guest, assets: [...(photo ? [photo] : []), ...data.assets.filter((a: any) => !photo || a.role !== "hero")] };
  };
  const compiled = (result: any) => { if (!result.ok) throw new Error(JSON.stringify(result.errors)); return result.data; };
  switch (diseno) {
    case "vitral": return <Vitral data={change(samples.normal, hero("vitral"))} />;
    case "dalia-coral": return <Dalia data={change(samples.normal, hero("dalia-coral"))} />;
    case "jardin-de-papel": return <Jardin data={change(samples.normal, hero("jardin-de-papel"))} />;
    case "olivo": return <Olivo data={change(weddingSamples.normal)} />;
    case "hilo-azul": return <Hilo data={change(hiloFixture)} />;
    case "cuento-de-hadas": return <Cuento data={change(cuentoFixture)} />;
    case "vino-editorial": return <Vino data={change(demo)} />;
    case "rosa-ceremonial": return <Rosa data={change((projectRosa as any)({ config: compiled(compileRosa(rosaFixtureInput(true))), assets: [], guest }))} />;
    case "xv-romantico": return <Romantico data={change((projectXvRomantico as any)({ config: compiled(compileXvRomantico(xvRomanticoFixtureInput(true))), assets: [], guest }))} />;
    default: return <Luz data={change((projectLuz as any)({ config: compiled(compileLuz(luzDeGraciaFixtureInput(true))), assets: [], guest }))} />;
  }
}
