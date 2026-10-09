"use client";
import { advertisingConsent } from "./browser";
type Pixel = ((...args: unknown[]) => void) & { queue?: unknown[][]; push?: Pixel; loaded?: boolean; version?: string; callMethod?: (...args: unknown[]) => void };
declare global { interface Window { fbq?: Pixel; _fbq?: Pixel } }
const delivered = new Set<string>();
/** Only persisted requests can call this; Purchase is never a browser event. */
export function trackPersistedLead(eventId: string) {
  try {
    const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
    if (!pixelId || !/^\d+$/.test(pixelId) || !advertisingConsent() || delivered.has(eventId)) return;
    if (!window.fbq) {
      // Respect an existing provider/script. Do not install a second Pixel.
      if (document.querySelector('script[src*="connect.facebook.net"]')) return;
      const fbq: Pixel = (...args) => { if (fbq.callMethod) fbq.callMethod(...args); else fbq.queue!.push(args); };
      fbq.queue = []; fbq.push = fbq; fbq.loaded = true; fbq.version = "2.0";
      window.fbq = fbq; window._fbq = fbq;
      const script = document.createElement("script");
      script.async = true; script.src = "https://connect.facebook.net/en_US/fbevents.js";
      document.head.append(script);
      fbq("init", pixelId);
    }
    window.fbq("consent", "grant");
    window.fbq("track", "Lead", {}, { eventID: eventId });
    delivered.add(eventId);
  } catch { /* Optional provider never blocks the saved-request screen. */ }
}
