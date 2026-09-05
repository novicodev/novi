/**
 * Resolve the slug that identifies the public invitation page.
 *
 * Project-owned events publish at `projects.slug`; legacy and independent
 * events publish at `events.slug`. Keep this rule in one place so guest
 * links, runtime snapshots, and public reads cannot drift apart.
 */
export function resolvePublicInvitationSlug(
  eventSlug: string,
  projectSlug?: string | null,
): string {
  return projectSlug?.trim() || eventSlug.trim();
}
