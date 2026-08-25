// Personalized RSVP link for a guest (MVP Flujo B).
// Pure function — the site URL is a parameter (design D3 / open question 9):
// the CALLER resolves it, passing `process.env.NEXT_PUBLIC_SITE_URL` with a
// `http://localhost:3000` fallback (the canonical env var documented in
// .env.example). This keeps the core framework-agnostic and env-free.
// Output: `<siteUrl>/<slug>?invitacion=<token>` (transport = ?invitacion=).

export function buildRsvpLink(siteUrl: string, slug: string, token: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  return `${base}/${slug}?invitacion=${token}`;
}
