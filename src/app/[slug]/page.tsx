/* eslint-disable react-hooks/static-components -- factory pattern: getRenderer returns component type, not create-in-render */
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { isBlockedSlug } from "@/lib/slug";
import { eventLine, invitationMetadata } from "@/lib/shareMetadata";
import { getRenderer } from "@/invitations/legacy/InvitationRenderer";
import { getTemplate } from "@/invitations/legacy/templates/registry";
import { getGuestByToken, resolveIdentityName } from "@/lib/guest-rsvp/get-guest-by-token";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { loadInvitationData } from "@/invitations/runtime/loadInvitationData";
import { isLegacyRuntimeDocument } from "@/invitations/runtime/types";
import { isAuthoredRuntimeDocument } from "@/invitations/templates/registry";
import {
  parsePublishedInvitationConfig,
  resolvePublicInvitationPipeline,
  type PublishedInvitationRow,
} from "@/lib/public-invitation";

type Params = { slug: string };

// Next 16 yields `string | string[]` for repeated params (e.g. `?invitacion=a&invitacion=b`).
type SearchParams = { invitacion?: string | string[] };

/** The public view is the only route dispatcher and publication boundary. */
const VIEW_SELECT = "slug, published_config, published_runtime, template_key, project_id, event_id, project_mode";

export async function generateMetadata(props: {
  params: Promise<Params>;
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const metadata = await sharedMetadata(props.params);
  // The personal link names its guest, so it never goes to a search engine. The
  // title, the description and the picture are those of the general link.
  return (await props.searchParams).invitacion === undefined ? metadata : { ...metadata, robots: { index: false, follow: false } };
}

async function sharedMetadata(params: Promise<Params>): Promise<Metadata> {
  const { slug } = await params;

  if (isBlockedSlug(slug)) {
    return { title: "No encontrado — Novi" };
  }

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("published_invitations")
      .select(VIEW_SELECT)
      .eq("slug", slug)
      .maybeSingle();

    const row = data as PublishedInvitationRow | null;
    if (!row) {
      return { title: "No encontrado — Novi" };
    }

    const pipeline = resolvePublicInvitationPipeline(row);
    if (pipeline === "shared-runtime") {
      const runtime = await loadInvitationData(slug);
      if (!runtime) return { title: "No encontrado — Novi" };
      const title = runtime.content.hero.title.trim() || slug;
      const event = isLegacyRuntimeDocument(runtime)
        ? runtime.event
        : isAuthoredRuntimeDocument(runtime) ? runtime.publicFacts.event : runtime.facts.event;
      return invitationMetadata({ slug, title, description: eventLine(event), template: runtime.release.implementationKey });
    }

    if (pipeline !== "legacy-template") {
      return { title: "No encontrado — Novi" };
    }

    // Failure-tolerant: shares the page's read-boundary parse; a hard-invalid
    // blob falls back to the slug (metadata never 404s).
    const config = parsePublishedInvitationConfig(row.published_config);
    const title = config?.hero.title?.trim() || config?.event.name || slug;
    const description =
      config?.event.description || config?.hero.subtitle || `Invitación ${title}`;

    return invitationMetadata({ slug, title, description });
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

  // WU-6 dual resolve: the published_invitations view (projects.slug UNION ALL
  // legacy events.slug). The view IS the publication gate — it exposes only
  // status='published' rows (projects branch AND legacy branch), so a draft
  // project returns 0 rows → 404 (draft is NOT public). Only published_config
  // is projected, never invitation_config/draft_config.
  const { data, error } = await supabase
    .from("published_invitations")
    .select(VIEW_SELECT)
    .eq("slug", slug)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }
  const row = data as PublishedInvitationRow;
  const pipeline = resolvePublicInvitationPipeline(row);

  // The mode is a public, database-owned discriminator. A Shared Runtime
  // project must resolve only its validated runtime snapshot; it can never
  // fall through to a legacy config if that snapshot is missing or invalid.
  if (pipeline === "shared-runtime") {
    const token = typeof invitacion === "string" ? invitacion : null;
    const runtime = await loadInvitationData(slug, token);
    if (!runtime) notFound();
    return <InvitationRuntime data={runtime} />;
  }

  if (pipeline !== "legacy-template") {
    notFound();
  }

  // Legacy-template only: migrator at the published READ boundary, then a
  // PERMISSIVE parse: a stray/unknown key is stripped by Zod and the page
  // renders — notFound() only on a hard-invalid blob.
  const config = parsePublishedInvitationConfig(row.published_config);
  if (!config) {
    notFound();
  }

  // Dispatch via registry factory — no template-id literals: the view's
  // template_key (= templates.definition_ref, or legacy events.template) is
  // resolved through getRenderer; unknown key ⇒ 404, no fallback.
  const templateKey = row.template_key ?? null;
  const Renderer = getRenderer(templateKey);

  if (!Renderer) {
    notFound();
  }

  // Slice C carve-out (public-invitation delta): resolve `?invitacion=` →
  // guest identity SERVER-SIDE via the read-only anon RPC `get_guest_rsvp`,
  // invoked through the page's own cookie anon client (NEVER the anon RPC
  // from the client bundle — the RPC is the novi⇄Astro contract). The RPC
  // returns the guest's own `slug` with NO events join and NO published
  // filter (migration 20260825000004): publication is THIS PAGE's decision —
  // the view query above already gates status='published', so a draft never
  // renders. resolveIdentityName binds the resolved slug to the page's own
  // slug param, and getGuestByToken short-circuits malformed tokens. Only
  // the templates that consume identityName trigger the RPC
  // (registry supportsGuestIdentity gate — no wasted call on templates that
  // ignore it). Invalid/absent/not_found/rpc_error all yield null → the page
  // renders EXACTLY as today (generic, no error, no partial identity, never
  // notFound()).
  let identityName: string | null = null;
  if (
    templateKey !== null &&
    getTemplate(templateKey)?.supportsGuestIdentity === true &&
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

  return <Renderer config={config} identityName={identityName} />;
}
