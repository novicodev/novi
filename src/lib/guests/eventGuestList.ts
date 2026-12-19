import { listGuests } from "@/lib/actions/guests";
import type { ActionResult } from "@/lib/actions/events";
import { buildRsvpLinkForImplementation } from "@/lib/guest-rsvp/build-rsvp-link";
import type { GuestRow } from "@/lib/guest-rsvp/types";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { resolveSiteUrl, type GuestCounts } from "@/lib/validation/guests";

export interface GuestWithLink extends GuestRow {
  link: string;
}

export interface EventGuestList {
  rows: GuestWithLink[];
  counts: GuestCounts;
}

/**
 * Guests of an event with each personalized RSVP link, shared by the order's
 * Invitados tab and the legacy /admin/events/[id]/guests page (#376).
 * listGuests runs the admin gate and the guest-management permission first;
 * the Astro implementation (if any) only changes where the link points.
 */
export async function loadEventGuestList(eventId: string): Promise<ActionResult<EventGuestList>> {
  const result = await listGuests(eventId);
  if (!result.success) return result;

  const supabase = createServiceRoleClient();
  const { data: event } = await supabase.from("events").select("project_id").eq("id", eventId).maybeSingle();
  const implementation = event?.project_id
    ? (await supabase
        .from("project_invitation_implementations")
        .select("deployment_ref, route_ref")
        .eq("project_id", event.project_id)
        .eq("kind", "astro")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()).data
    : null;

  const { guests, counts, slug } = result.data;
  const siteUrl = resolveSiteUrl();
  return {
    success: true,
    data: {
      rows: guests.map((guest) => ({
        ...guest,
        link: buildRsvpLinkForImplementation(siteUrl, slug, guest.token, implementation),
      })),
      counts,
    },
  };
}
