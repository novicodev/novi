import { weddingDemo } from "@/invitations/kit/scenes/weddingSamples";
import Invitation from "@/invitations/templates/azahar/v1/Invitation";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ nombre?: string; clip?: string }> }) {
  const { nombre, clip } = await searchParams;
  return <Invitation data={{ ...weddingDemo, capabilities: { ...weddingDemo.capabilities, music: undefined }, assets: weddingDemo.assets.filter((a) => a.role !== "audio"), content: { ...weddingDemo.content, wedding: { ...weddingDemo.content.wedding, story: clip ? undefined : weddingDemo.content.wedding?.story }, hero: { ...weddingDemo.content.hero, protagonist: nombre ?? "Elena y Tomás" } } }} />;
}
