import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Invitation from "@/invitations/templates/vino-editorial/v1/Invitation";
import { abundant, demo, minimal } from "@/invitations/templates/vino-editorial/v1/fixtures";

export const metadata: Metadata = { title: "Moño rosa · revisión de diseño", robots: { index: false, follow: false } };

/** Design review with short and abundant data; the public demo lives in /invitaciones. */
export default async function Page({ searchParams }: { searchParams: Promise<{ fixture?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { fixture } = await searchParams;
  const data = fixture === "abundante" ? abundant : fixture === "minimo" ? minimal : demo;
  const protagonist = ["Sofía", "Isabella", "Valentina", "María José"].find(name => name === fixture);
  if (protagonist) return <Invitation data={{ ...demo, content: { ...demo.content, hero: { ...demo.content.hero, protagonist } } }} />;
  if (fixture === "transporte") return <Invitation data={{ ...abundant, content: { ...abundant.content, details: {} } }} />;
  return <Invitation data={data} />;
}
