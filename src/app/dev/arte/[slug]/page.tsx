import { weddingDemo } from "@/invitations/kit/scenes/weddingSamples";
import Invitation from "@/invitations/templates/olivo/v1/Invitation";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ nombre?: string }> }) {
  const { nombre } = await searchParams;
  return <Invitation data={{ ...weddingDemo, capabilities: { ...weddingDemo.capabilities, music: undefined }, assets: weddingDemo.assets.filter((a) => a.role !== "audio"), content: { ...weddingDemo.content, hero: { ...weddingDemo.content.hero, protagonist: nombre ?? "Elena y Tomás" } } }} />;
}
