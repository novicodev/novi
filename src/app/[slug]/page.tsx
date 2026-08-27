/* eslint-disable react-hooks/static-components -- factory pattern: getRenderer returns component type, not create-in-render */
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { isBlockedSlug } from "@/lib/slug";
import { InvitationConfigSchema } from "@/lib/validation/invitation";
import { migrateConfig } from "@/lib/validation/migrations/invitationConfig";
import { getRenderer } from "@/invitations/renderer/InvitationRenderer";
import { getTemplate } from "@/templates/registry";
import { getGuestByToken, resolveIdentityName } from "@/lib/guest-rsvp/get-guest-by-token";

type Params = { slug: string };

// Next 16 yields `string | string[]` for repeated params (e.g. `?invitacion=a&invitacion=b`).
type SearchParams = { invitacion?: string | string[] };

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
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<SearchParams>;
}) {
  const { slug } = await params;
  const { invitacion } = await searchParams;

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

  // Migrator at the published READ boundary (spec: config-migration), then a
  // PERMISSIVE parse: a stray/unknown key is stripped by Zod and the page
  // renders — notFound() only on a hard-invalid blob. generateMetadata above
  // deliberately stays migrator-free: it is failure-tolerant (title falls
  // back to the slug) and its permissive parse keeps v0 blobs' titles working.
  const { config: migratedPublished } = migrateConfig(data.published_config);
  const parsed = InvitationConfigSchema.safeParse(migratedPublished);
  if (!parsed.success) {
    notFound();
  }

  // Dispatch via registry factory — null-safe: unknown/unset template ⇒ 404, no fallback
  const templateId = (data as { template?: string | null }).template ?? null;
  const Renderer = getRenderer(templateId);

  if (!Renderer) {
    notFound();
  }

  // Slice C carve-out (public-invitation delta): resolve `?invitacion=` →
  // guest identity SERVER-SIDE via the read-only anon RPC `get_guest_rsvp`,
  // invoked through the page's own cookie anon client (NEVER the anon RPC
  // from the client bundle — the RPC is the novi⇄Astro contract). The RPC
  // returns the guest's own `slug` with NO events join and NO published
  // filter (migration 20260825000004): publication is THIS PAGE's decision —
  // the query above already gates `status='published'`, so a draft never
  // renders. resolveIdentityName binds the resolved slug to the page's own
  // slug param, and getGuestByToken short-circuits malformed tokens. Only
  // the templates that consume identityName trigger the RPC
  // (registry supportsGuestIdentity gate — no wasted call on templates that
  // ignore it). Invalid/absent/not_found/rpc_error all yield null → the page
  // renders EXACTLY as today (generic, no error, no partial identity, never
  // notFound()).
  let identityName: string | null = null;
  if (
    templateId !== null &&
    getTemplate(templateId)?.supportsGuestIdentity === true &&
    typeof invitacion === "string"
  ) {
    try {
      identityName = resolveIdentityName(await getGuestByToken(supabase, invitacion), slug);
    } catch {
      // Token failure never 500s the page — the invariant is LOCAL to this
      // resolution, independent of the core's own error handling.
      identityName = null;
    }
  }

  return <Renderer config={parsed.data} identityName={identityName} />;
}
