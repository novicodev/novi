"use client";
import { advertisingChoice, advertisingReady } from "./advertising-choice";
import { AttributionSchema, PublicEventSchema, firstAttribution, type Attribution, type PublicEvent } from "./contracts";
import { withoutAdvertisingIds } from "./consent";

const storageKey = "novi:commercial-attribution:v1";
const maxAge = 24 * 60 * 60 * 1000;
/** Ad click of this page load's first contact. In memory only: it is stored and sent after consent. */
let arrivalClick: string | null = null;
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
    if (!saved && params.has("fbclid")) arrivalClick = params.get("fbclid");
    if (consent && !saved && arrivalClick) params.set("fbclid", arrivalClick);
    if (consent) for (const key of ["_fbc", "_fbp"]) {
      const value = document.cookie.split("; ").find((cookie) => cookie.startsWith(`${key}=`))?.slice(key.length + 1);
      if (value) params.set(key, value);
    }
    let value = firstAttribution(saved, params, consent);
    // The choice usually comes after the first contact was saved without advertising IDs.
    // Complete it with that same arrival's click and Pixel's browser identity; never
    // attach a later click/campaign to first contact.
    const complete = (ids: Partial<Attribution>) => {
      const next = AttributionSchema.safeParse({ ...value, ...ids, advertising_consent: true });
      if (next.success) value = next.data;
    };
    if (consent && value) {
      if (!value.fbclid && !value._fbc && arrivalClick) complete({ fbclid: arrivalClick });
      const fbc = params.get("_fbc");
      if (!value._fbc && value.fbclid && fbc?.endsWith(`.${value.fbclid}`)) complete({ _fbc: fbc });
      const fbp = params.get("_fbp");
      if (!value._fbp && fbp) complete({ _fbp: fbp });
    }
    const allowed = withoutAdvertisingIds(value, consent);
    // Until the server confirms the choice, return nothing advertising-related but keep
    // what an earlier consented page saved: every full page load starts in that state.
    const stored = advertisingReady() ? allowed ?? {} : value;
    if (value) sessionStorage.setItem(storageKey, JSON.stringify({ value: stored, at: saved ? raw.at : Date.now() }));
    return allowed;
  } catch { return null; }
}

/** Clear advertising identity from retryable local evidence without removing occurrences. */
export function clearAdvertisingAttribution() {
  browserAttribution();
  arrivalClick = null;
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
