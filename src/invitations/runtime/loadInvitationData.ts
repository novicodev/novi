import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getGuestByToken } from "@/lib/guest-rsvp/get-guest-by-token";
import { isBlockedSlug, isValidSlug } from "@/lib/slug";
import { PublishedInvitationDataSchema } from "./schema";
import { hasRuntimeRelease } from "./registry";
import { isLegacyRuntimeDocument, type InvitationData } from "./types";
import { resolvePublicInvitationSlug } from "@/lib/public-invitation-slug";

type RuntimePublishedRow = {
  slug: string;
  published_runtime: unknown;
  project_id: string | null;
  event_id: string | null;
};

/**
 * Runtime public boundary: reads only the published snapshot exposed by the
 * security-invoker view. Draft runtime data is never selected here.
 */
export const loadInvitationData = cache(
  async (slug: string, invitationToken?: string | null): Promise<InvitationData | null> => {
    if (!isValidSlug(slug) || isBlockedSlug(slug)) return null;

    let supabase;
    try {
      supabase = await createClient();
    } catch {
      return null;
    }

    const { data, error } = await supabase
      .from("published_invitations")
      .select("slug, published_runtime, project_id, event_id")
      .eq("slug", slug)
      .maybeSingle();

    if (error || !data) return null;

    const row = data as RuntimePublishedRow;
    const parsed = PublishedInvitationDataSchema.safeParse(row.published_runtime);
    if (!parsed.success) return null;
    if (!isLegacyRuntimeDocument(parsed.data)) return null;
    const runtime = parsed.data;
    const publicSlug = resolvePublicInvitationSlug(
      runtime.event.slug,
      row.project_id ? row.slug : null,
    );
    if (publicSlug !== row.slug) return null;
    if (!hasRuntimeRelease(runtime.release)) return null;
    // The registry has loaders only for legacy bespoke releases. The shared
    // contract intentionally validates before its renderer exists.

    let guest: InvitationData["guest"] = null;
    if (
      runtime.capabilities.includes("guest-personalization") &&
      typeof invitationToken === "string" &&
      invitationToken.length > 0
    ) {
      const result = await getGuestByToken(supabase, invitationToken);
      if (result.ok && result.data.slug === slug) {
        guest = {
          name: result.data.name,
          treatment: result.data.treatment,
        };
      }
    }

    return { ...runtime, guest };
  },
);
