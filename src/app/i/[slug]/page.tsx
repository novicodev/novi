import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { loadInvitationData } from "@/invitations/runtime/loadInvitationData";
import { isLegacyRuntimeDocument } from "@/invitations/runtime/types";

type Params = { slug: string };
type SearchParams = { invitacion?: string | string[] };

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadInvitationData(slug);
  if (!data) return { title: "No encontrado — Novi" };
  if (isLegacyRuntimeDocument(data)) {
    return {
      title: `${data.content.hero.title} · ${data.content.hero.protagonist}`,
      description: `${data.event.name} — ${data.event.venue.name}`,
    };
  }
  return {
    title: `${data.content.hero.title} · ${data.content.hero.protagonist}`,
    description: `${data.facts.event.name} — ${data.facts.event.venue.name}`,
  };
}

export default async function RuntimeInvitationPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<SearchParams>;
}) {
  const { slug } = await params;
  const { invitacion } = await searchParams;
  const token = typeof invitacion === "string" ? invitacion : null;
  const data = await loadInvitationData(slug, token);
  if (!data) notFound();
  return <InvitationRuntime data={data} />;
}
