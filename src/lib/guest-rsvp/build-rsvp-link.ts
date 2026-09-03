// Personalized RSVP link for a guest (MVP Flujo B).
// Pure function — the site URL is a parameter (design D3 / open question 9):
// the CALLER resolves it, passing `process.env.NEXT_PUBLIC_SITE_URL` with a
// `http://localhost:3000` fallback (the canonical env var documented in
// .env.example). This keeps the core framework-agnostic and env-free.
// Output: `<siteUrl>/<slug>?invitacion=<token>` (transport = ?invitacion=).
// Built with `new URL()` so a siteUrl that already carries a path or query is
// handled without breaking: the slug becomes the pathname, `invitacion` is
// set/replaced, and any pre-existing query params are preserved.

export function buildRsvpLink(siteUrl: string, slug: string, token: string): string {
  const url = new URL(siteUrl);
  const cleanSlug = slug.replace(/^\/+|\/+$/g, "");
  url.pathname = cleanSlug ? `/${cleanSlug}` : "/";
  url.searchParams.set("invitacion", token);
  return url.toString();
}

/** Build a guest link from optional project implementation metadata. */
export function buildRsvpLinkForImplementation(
  fallbackSiteUrl: string,
  fallbackSlug: string,
  token: string,
  implementation?: { deployment_ref?: string | null; route_ref?: string | null } | null,
): string {
  const deploymentRef = implementation?.deployment_ref?.trim();
  if (!deploymentRef) return buildRsvpLink(fallbackSiteUrl, fallbackSlug, token);

  try {
    const deploymentUrl = new URL(deploymentRef);
    if (deploymentUrl.protocol !== "http:" && deploymentUrl.protocol !== "https:") {
      return buildRsvpLink(fallbackSiteUrl, fallbackSlug, token);
    }
    return buildRsvpLink(deploymentUrl.toString(), implementation?.route_ref?.trim() ?? "", token);
  } catch {
    return buildRsvpLink(fallbackSiteUrl, fallbackSlug, token);
  }
}
