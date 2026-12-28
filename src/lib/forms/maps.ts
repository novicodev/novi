const MAPS_HOSTS = ["maps.google.com", "maps.google.com.co"];
const GOOGLE_HOSTS = ["google.com", "www.google.com", "google.com.co", "www.google.com.co"];

/** One rule for the forms, the compiler and the published configuration. */
export function isGoogleMapsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    const maps = url.pathname === "/maps" || url.pathname.startsWith("/maps/");
    return MAPS_HOSTS.includes(url.hostname)
      || GOOGLE_HOSTS.includes(url.hostname) && maps
      || url.hostname === "maps.app.goo.gl" && url.pathname.length > 1
      || url.hostname === "goo.gl" && /^\/maps\/./.test(url.pathname);
  } catch { return false; }
}

/** Sharing from Google Maps often copies the place name too: keep only its link. */
export function extractMapsUrl(value: string): string {
  const text = value.trim();
  for (const part of text.split(/\s+/)) {
    const link = part.replace(/^http:\/\//i, "https://").replace(/[.,;)]+$/, "");
    const candidate = /^https:\/\//i.test(link) ? link : `https://${link}`;
    if (isGoogleMapsUrl(candidate)) return candidate;
  }
  return text;
}
