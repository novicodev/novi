"use client";
import { advertisingConsent } from "./browser";
type Pixel = ((...args: unknown[]) => void) & { queue?: unknown[][]; push?: Pixel; loaded?: boolean; version?: string; callMethod?: (...args: unknown[]) => void };
declare global { interface Window { fbq?: Pixel; _fbq?: Pixel } }
const delivered = new Set<string>();
function consentedPixel(): Pixel | null {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  if (!pixelId || !/^\d+$/.test(pixelId) || !advertisingConsent()) return null;
  if (!window.fbq) {
    if (document.querySelector('script[src*="connect.facebook.net"]')) return null;
    const fbq: Pixel = (...args) => { if (fbq.callMethod) fbq.callMethod(...args); else fbq.queue!.push(args); };
    fbq.queue = []; fbq.push = fbq; fbq.loaded = true; fbq.version = "2.0";
    window.fbq = fbq; window._fbq = fbq;
    const script = document.createElement("script");
    script.async = true; script.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.append(script);
    fbq("consent", "grant");
    fbq("init", pixelId);
  }
  window.fbq("consent", "grant");
  return window.fbq;
}
export function trackPageView() {
  try { consentedPixel()?.("track", "PageView"); } catch { /* Optional provider. */ }
}
export function revokePixelConsent() {
  try {
    if (window.fbq?.queue) window.fbq.queue = window.fbq.queue.filter((entry) => !["track", "trackCustom"].includes(String(entry[0])));
    window.fbq?.("consent", "revoke");
  } catch { /* Optional provider. */ }
}
/** Only persisted requests can call this; Purchase is never a browser event. */
export function trackPersistedLead(eventId: string) {
  try {
    if (delivered.has(eventId)) return;
    const pixel = consentedPixel();
    if (!pixel) return;
    pixel("track", "Lead", {}, { eventID: eventId });
    delivered.add(eventId);
  } catch { /* Optional provider never blocks the saved-request screen. */ }
}

/** Explicit post-request WhatsApp click; ID is shared with the internal/CAPI event. */
export function trackContact(eventId: string) {
  try {
    const key = `Contact:${eventId}`;
    if (delivered.has(key)) return;
    const pixel = consentedPixel();
    if (!pixel) return;
    pixel("track", "Contact", {}, { eventID: eventId });
    delivered.add(key);
  } catch { /* Optional provider never blocks opening WhatsApp. */ }
}
