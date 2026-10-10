"use client";
import { advertisingChoice } from "./advertising-choice";
import { AttributionSchema, PublicEventSchema, firstAttribution, type Attribution, type PublicEvent } from "./contracts";

const storageKey = "novi:commercial-attribution:v1";
const maxAge = 24 * 60 * 60 * 1000;
export function advertisingConsent() {
  return advertisingChoice() === "granted";
}
export function browserAttribution(): Attribution | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    const parsed = AttributionSchema.safeParse(raw?.value);
    const saved = parsed.success && Date.now() - raw.at < maxAge ? parsed.data : null;
    const params = new URLSearchParams(location.search);
    const consent = advertisingConsent();
    if (consent) for (const key of ["_fbc", "_fbp"]) {
      const value = document.cookie.split("; ").find((cookie) => cookie.startsWith(`${key}=`))?.slice(key.length + 1);
      if (value) params.set(key, value);
    }
    let value = firstAttribution(saved, params, consent);
    // Pixel can create its browser ID after an explicit choice made on this page.
    // Add only browser identity; never attach a later click/campaign to first contact.
    if (consent && value && !value._fbp && params.get("_fbp")) {
      const enriched = AttributionSchema.safeParse({ ...value, _fbp: params.get("_fbp"), advertising_consent: true });
      if (enriched.success) value = enriched.data;
    }
    if (value) {
      if (!consent) { delete value.fbclid; delete value._fbc; delete value._fbp; delete value.advertising_consent; }
      sessionStorage.setItem(storageKey, JSON.stringify({ value, at: saved ? raw.at : Date.now() }));
    }
    return value;
  } catch { return null; }
}

/** Clear advertising identity from retryable local evidence without removing occurrences. */
export function clearAdvertisingAttribution() {
  browserAttribution();
  try {
    const queue = JSON.parse(sessionStorage.getItem(queueKey) ?? "[]") as { event: PublicEvent }[];
    for (const item of queue) {
      if (!item.event?.attribution) continue;
      delete item.event.attribution.fbclid;
      delete item.event.attribution._fbc;
      delete item.event.attribution._fbp;
      delete item.event.attribution.advertising_consent;
    }
    sessionStorage.setItem(queueKey, JSON.stringify(queue));
  } catch { /* Optional storage cannot block a refusal. */ }
}

export function trackPublicEvent(event: Omit<PublicEvent, "attribution">) {
  try {
    const parsed = PublicEventSchema.safeParse({ ...event, attribution: browserAttribution() });
    if (!parsed.success) return;
    const queue = JSON.parse(sessionStorage.getItem(queueKey) ?? "[]");
    queue.push({ at: Date.now(), event: parsed.data });
    sessionStorage.setItem(queueKey, JSON.stringify(queue.slice(-100)));
    void flushPublicEvents();
  } catch { /* Tracking never interrupts interaction. */ }
}

/** Retry the same allowlisted occurrences after transport failures, never a new ID. */
const queueKey = "novi:commercial-events:v1";
let flushing = false;
export async function flushPublicEvents() {
  if (flushing) return;
  flushing = true;
  try {
    for (let attempt = 0; attempt < 100; attempt++) {
      const queue = JSON.parse(sessionStorage.getItem(queueKey) ?? "[]") as { at: number; event: PublicEvent }[];
      const item = queue[0];
      if (!item) break;
      const parsed = PublicEventSchema.safeParse(item.event);
      if (!parsed.success || Date.now() - item.at > maxAge) { removeOccurrence(item.event?.occurrenceId); continue; }
      const event = parsed.data;
      if (!advertisingConsent() && event.attribution) {
        delete event.attribution.fbclid; delete event.attribution._fbc; delete event.attribution._fbp; delete event.attribution.advertising_consent;
      }
      const response = await fetch("/api/analytics", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(event), keepalive: true, signal: AbortSignal.timeout(5000) });
      if (response.ok || response.status === 400 || response.status === 403 || response.status === 413) removeOccurrence(event.occurrenceId);
      else break;
    }
  } catch { /* A later public navigation can retry. */ }
  finally { flushing = false; }
}
function removeOccurrence(id: string) {
  const queue = JSON.parse(sessionStorage.getItem(queueKey) ?? "[]") as { event: PublicEvent }[];
  sessionStorage.setItem(queueKey, JSON.stringify(queue.filter((item) => item.event.occurrenceId !== id)));
}
