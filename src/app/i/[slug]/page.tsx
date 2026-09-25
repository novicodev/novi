import type { Metadata } from "next";
import { redirect } from "next/navigation";

type Params = { slug: string };
type SearchParams = { invitacion?: string | string[] };

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  return { title: `Invitación — ${slug}` };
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
  const query = typeof invitacion === "string"
    ? `?invitacion=${encodeURIComponent(invitacion)}`
    : "";
  redirect(`/${slug}${query}`);
}
