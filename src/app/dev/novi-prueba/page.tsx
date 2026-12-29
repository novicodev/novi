import { samples } from "@/invitations/kit/scenes/samples";
import type { XvData } from "@/invitations/kit/scenes/facts";
import Invitation from "@/invitations/templates/hasta-la-medianoche/v1/Invitation";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ caso?: string; canal?: string; foto?: string; dia?: string; para?: string; trato?: string }> }) {
  const { caso = "normal", canal, foto, dia, para, trato } = await searchParams, base = samples[caso], { whatsappRsvp, ...rest } = base.capabilities;
  const data = { ...base, guest: para ? { name: para, treatment: trato ?? null } : canal === "novi" ? null : base.guest, capabilities: canal === "novi" ? { ...rest, noviRsvp: { payload: { version: 1, greeting: true } } } : { ...rest, whatsappRsvp }, assets: [...base.assets.filter(({ role }) => role !== "hero"), ...(foto ? [{ role: "hero", src: foto, alt: "Prueba" }] : [])] } as XvData;
  if (dia) data.content = { ...data.content, moments: data.content.moments.map((m) => ({ ...m, time: m.kind === "ceremony" ? "10:20" : "13:05", date: m.kind === "ceremony" ? "2027-11-19" : m.date })) };
  return <Invitation data={data} />;
}
