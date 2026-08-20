const BUCKET = "invitation-assets" as const;

export const INVITATION_ASSETS_BUCKET = BUCKET;

/**
 * Build a Storage object key for a gallery image.
 * Example: events/<eventId>/gallery/<uuid>.jpg
 */
export function galleryPath(
  eventId: string,
  uuid: string,
  ext: string
): string {
  const cleanExt = ext.replace(/^\./, "").toLowerCase();
  return `events/${eventId}/gallery/${uuid}.${cleanExt}`;
}

/**
 * Build a Storage object key for a hero image.
 * Example: events/<eventId>/hero/<uuid>.jpg
 */
export function heroPath(
  eventId: string,
  uuid: string,
  ext: string
): string {
  const cleanExt = ext.replace(/^\./, "").toLowerCase();
  return `events/${eventId}/hero/${uuid}.${cleanExt}`;
}

/**
 * Parse an object key and extract the eventId prefix.
 * Returns null if the path does not match the expected pattern.
 */
export function parseEventId(path: string): string | null {
  const match = path.match(/^events\/([^/]+)\//);
  return match ? match[1] : null;
}

/**
 * Validate that a Storage path is inside the expected events/{eventId}/ subtree.
 */
export function isValidInvitationAssetPath(path: string): boolean {
  return /^events\/[a-f0-9-]+\/(gallery|hero)\/[a-f0-9-]+\.[a-z0-9]+$/i.test(
    path
  );
}

/**
 * Public URL helpers — compose Supabase Storage public URL.
 * Requires NEXT_PUBLIC_SUPABASE_URL to be set.
 */
export function publicAssetUrl(objectPath: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  if (!base) return objectPath;
  return `${base}/storage/v1/object/public/${BUCKET}/${objectPath}`;
}
