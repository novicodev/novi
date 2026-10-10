"use client";
import { clearAdvertisingAttribution } from "./browser";
import { revokePixelConsent } from "./pixel";
import { CONSENT_VERSION, type AdvertisingChoice } from "./consent-contract";
export const CONSENT_EVENT = "novi:advertising-consent";
export const PREFERENCES_EVENT = "novi:privacy-preferences";
const listeners = new Set<() => void>();
const pendingKey = "novi:pending-advertising-refusal";
let choice: AdvertisingChoice | null = null;
let expiresAt = 0;
let initialized = false;
let running: Promise<void> | null = null;
let changing = false;
let generation = 0;
let problem: "lookup" | "save" | null = null;
export function advertisingProblem() { return problem; }
export function advertisingSaving() { return changing; }
export function advertisingChoice() { return choice === "granted" && Date.now() >= expiresAt ? null : choice; }
export function suspendAdvertising() { generation++; publish(null); }
export function advertisingReady() { return initialized; }
function publish(value: AdvertisingChoice | null) {
  choice = value;
  if (value !== "granted") revokePixelConsent();
  listeners.forEach((listener) => listener());
  window.dispatchEvent(new Event(CONSENT_EVENT));
}
function pendingRefusal() { try { return localStorage.getItem(pendingKey) === "1"; } catch { return false; } }
function markRefusal(value: boolean) { try { if (value) localStorage.setItem(pendingKey, "1"); else localStorage.removeItem(pendingKey); } catch { /* Cookie/server remains authoritative. */ } }
export async function refreshAdvertising() {
  if (changing) return;
  if (running) return running;
  running = (async () => {
    const current = generation;
    try {
      if (pendingRefusal()) {
        try { await chooseAdvertising("denied"); } catch { /* Keep the refusal and its save error. */ }
        return;
      }
      const response = await fetch("/api/privacy", { cache: "no-store", signal: AbortSignal.timeout(5000) });
      const body = await response.json();
      if (generation !== current) return;
      if (!response.ok) throw new Error("consent_lookup_failed");
      problem = null;
      expiresAt = Date.parse(body.expiresAt);
      publish(expiresAt > Date.now() && ["granted", "denied"].includes(body.state) ? body.state : null);
    } catch { if (generation === current) { problem = "lookup"; publish(null); } }
    finally { initialized = true; listeners.forEach((listener) => listener()); }
  })();
  try { await running; } finally { running = null; }
}
export async function chooseAdvertising(value: AdvertisingChoice) {
  if (changing) throw new Error("choice_in_progress");
  changing = true;
  problem = null;
  generation++;
  // Refusal takes effect locally before the server round trip, including retries.
  publish(value === "denied" ? "denied" : null);
  if (value === "denied") {
    markRefusal(true);
    try {
      for (const name of ["_fbp", "_fbc"]) {
        const expired = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
        document.cookie = expired;
        const labels = location.hostname.split(".");
        for (let i = 0; i < labels.length - 1; i++) document.cookie = `${expired}; Domain=.${labels.slice(i).join(".")}`;
      }
    } catch { /* Cookie restrictions must not prevent saving refusal. */ }
    clearAdvertisingAttribution();
  }
  try {
    const response = await fetch("/api/privacy", { method: "POST", signal: AbortSignal.timeout(5000), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state: value, version: CONSENT_VERSION }) });
    const body = await response.json();
    if (!response.ok || body.state !== value || !(Date.parse(body.expiresAt) > Date.now())) throw new Error("consent_not_saved");
    expiresAt = Date.parse(body.expiresAt);
    markRefusal(false);
    initialized = true;
    publish(value);
    try { localStorage.setItem("novi:privacy-updated", String(Date.now())); } catch { /* Optional cross-tab notification. */ }
  } catch (error) {
    problem = "save";
    initialized = true;
    publish(value === "denied" ? "denied" : null);
    throw error;
  } finally { changing = false; listeners.forEach((listener) => listener()); }
}
export function subscribeAdvertising(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
