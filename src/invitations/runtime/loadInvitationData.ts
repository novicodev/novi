import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getGuestByToken } from "@/lib/guest-rsvp/get-guest-by-token";
import { isBlockedSlug, isValidSlug } from "@/lib/slug";
import { PublishedInvitationDataSchema } from "./schema";
import { hasRuntimeRelease } from "./registry";
import { resolvePublishedRuntimeAssets } from "./publicAssets";
import { resolveSharedRuntimeTheme } from "./theme";
import {
  isInvitationConfigV1,
  isXvRomanticoDocument, isRosaDocument, isLuzDocument,
  isLegacyRuntimeDocument,
  type RuntimeInvitationData,
} from "./types";
import { resolvePublicInvitationSlug } from "@/lib/public-invitation-slug";
import { renderRuntimeConfig } from "./renderRuntimeConfig";

type RuntimePublishedRow = {
  slug: string;
  published_runtime: unknown;
  project_id: string | null;
  event_id: string | null;
  project_mode: string | null;
};

/**
 * Runtime public boundary: reads only the published snapshot exposed by the
 * security-invoker view. Draft runtime data is never selected here.
 */
export const loadInvitationData = cache(
  async (slug: string, invitationToken?: string | null): Promise<RuntimeInvitationData | null> => {
    if (!isValidSlug(slug) || isBlockedSlug(slug)) return null;

    let supabase;
    try {
      supabase = await createClient();
    } catch {
      return null;
    }

    const { data, error } = await supabase
      .from("published_invitations")
      .select("slug, published_runtime, project_id, event_id, project_mode")
      .eq("slug", slug)
      .maybeSingle();

    if (error || !data) return null;

    const row = data as RuntimePublishedRow;
    if (row.project_mode !== "shared-runtime") return null;
    const parsed = PublishedInvitationDataSchema.safeParse(row.published_runtime);
    if (!parsed.success) return null;
    const runtime = parsed.data;
    const publicSlug = resolvePublicInvitationSlug(
      isLegacyRuntimeDocument(runtime)
        ? runtime.event.slug
        : (isInvitationConfigV1(runtime) || (isRosaDocument(runtime) || isXvRomanticoDocument(runtime) || isLuzDocument(runtime)))
          ? runtime.publicFacts.event.slug
          : runtime.facts.event.slug,
      row.project_id ? row.slug : null,
    );
    if (publicSlug !== row.slug) return null;
    if (!hasRuntimeRelease(runtime.release)) return null;

    let guest: RuntimeInvitationData["guest"] = null;
    if (
      ((isInvitationConfigV1(runtime) || (isRosaDocument(runtime) || isXvRomanticoDocument(runtime) || isLuzDocument(runtime)))
        ? Boolean(runtime.capabilities.guestPersonalization)
        : runtime.capabilities.includes("guest-personalization")) &&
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

    if (isLegacyRuntimeDocument(runtime)) return { ...runtime, guest };

    if (isInvitationConfigV1(runtime) || (isRosaDocument(runtime) || isXvRomanticoDocument(runtime) || isLuzDocument(runtime))) {
      return renderRuntimeConfig({
        config: runtime,
        assets: resolvePublishedRuntimeAssets(runtime.assets),
        guest,
      });
    }

    return {
      ...runtime,
      assets: resolvePublishedRuntimeAssets(runtime.assets),
      guest,
      rsvp: runtime.rsvp ?? null,
      music: null,
      theme: resolveSharedRuntimeTheme({
        layoutKey: runtime.layoutKey,
        colorPalette: runtime.themeTokens.colorPalette,
        typography: runtime.themeTokens.typography,
        overrides: runtime.themeTokens.overrides,
      }),
    };
  },
);
