import type { ReactNode } from "react";
import { xvDemoData } from "@/app/invitaciones/xvDemo";
import { hiloAbundantFixture } from "@/invitations/templates/hilo-azul/v1/fixtures";
import type { HiloAzulData } from "@/invitations/templates/hilo-azul/v1/facts";
import { cuentoFixture } from "@/invitations/templates/cuento-de-hadas/v1/fixtures";
import { demo as vinoFixture } from "@/invitations/templates/vino-editorial/v1/fixtures";
import Hilo from "@/invitations/templates/hilo-azul/v1/Invitation";
import Vitral from "@/invitations/templates/vitral/v1/Invitation";
import Papel from "@/invitations/templates/jardin-de-papel/v1/Invitation";
import Dalia from "@/invitations/templates/dalia-coral/v1/Invitation";
import Cuento from "@/invitations/templates/cuento-de-hadas/v1/Invitation";
import Vino from "@/invitations/templates/vino-editorial/v1/Invitation";
export const dynamic = "force-dynamic";
const rename = <T,>(data: T, from: string, to: string): T => JSON.parse(JSON.stringify(data).replaceAll(from, to));
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ nombre?: string; foto?: string }> }) {
  const { slug } = await params, { nombre, foto = "si" } = await searchParams;
  const xv = (s: string) => { const d = xvDemoData(`/invitation-releases/${s}/v1/foto.webp`); return { ...d, capabilities: { ...d.capabilities, music: undefined }, assets: foto === "no" ? [] : d.assets.filter((a) => a.role !== "audio"), content: { ...d.content, hero: { ...d.content.hero, protagonist: nombre ?? "Renata" } } }; };
  const h = xvDemoData("", "Mi mamá dice que las cosas bonitas se hacen puntada a puntada. Llevo quince años en esta y quiero que la veas.");
  const hilo = { ...hiloAbundantFixture, content: { ...h.content, hero: { ...h.content.hero, protagonist: nombre ?? "Renata" } }, capabilities: { ...hiloAbundantFixture.capabilities, music: undefined }, assets: foto === "no" ? [] : hiloAbundantFixture.assets.filter((a: { role: string }) => a.role !== "audio"), guest: null } as unknown as HiloAzulData;
  const pages: Record<string, () => ReactNode> = {
    "hilo-azul": () => <Hilo data={hilo} />, vitral: () => <Vitral data={xv("vitral")} />, "jardin-de-papel": () => <Papel data={xv("jardin-de-papel")} />, "dalia-coral": () => <Dalia data={xv("dalia-coral")} />,
    "cuento-de-hadas": () => <Cuento data={nombre ? rename(cuentoFixture, "Isabella", nombre) : cuentoFixture} />, "vino-editorial": () => <Vino data={nombre ? rename(vinoFixture, "Alma", nombre) : vinoFixture} preview />,
  };
  return pages[slug]();
}
