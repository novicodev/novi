/* eslint-disable react-hooks/static-components -- factory pattern: getRenderer returns component type, not create-in-render */
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { isBlockedSlug } from "@/lib/slug";
import { InvitationConfigSchema } from "@/lib/validation/invitation";
import { getRenderer } from "@/invitations/renderer/InvitationRenderer";

type Params = { slug: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;

  if (isBlockedSlug(slug)) {
    return { title: "No encontrado — Novi" };
  }

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("events")
      .select("published_config")
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle();

    if (!data?.published_config) {
      return { title: "No encontrado — Novi" };
    }

    const parsed = InvitationConfigSchema.safeParse(data.published_config);
    const title = parsed.success
      ? parsed.data.hero.title?.trim() || parsed.data.event.name || slug
      : slug;
    const description = parsed.success
      ? parsed.data.event.description || parsed.data.hero.subtitle || `Invitación ${title}`
      : `Invitación ${slug}`;

    return {
      title: `${title} — Novi`,
      description,
    };
  } catch {
    return { title: "Invitación — Novi" };
  }
}

export default async function PublicInvitationPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;

  // Blocklist check FIRST — before any DB query
  if (isBlockedSlug(slug)) {
    notFound();
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    notFound();
  }

  // Only published_config, only status='published' — never expose draft_config
  // Also fetch template for dispatch (null-safe fallback to basic)
  const { data, error } = await supabase
    .from("events")
    .select("id, slug, status, published_config, template")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  if (!data.published_config) {
    notFound();
  }

  // Validate published_config with Zod — drift guard
  const parsed = InvitationConfigSchema.safeParse(data.published_config);
  if (!parsed.success) {
    notFound();
  }

  // Dispatch via registry factory — null-safe: unknown template → notFound() unless we fallback to basic
  const templateId = (data as { template?: string | null }).template ?? null;
  const Renderer = getRenderer(templateId);

  if (!Renderer) {
    // Unknown template with valid config: try basic fallback, otherwise 404
    const Fallback = getRenderer("basic-event-v1");
    if (Fallback) {
      return <Fallback config={parsed.data} />;
    }
    notFound();
  }

  return <Renderer config={parsed.data} />;
}
