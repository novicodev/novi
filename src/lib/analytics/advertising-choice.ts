"use client";
import { browserAttribution } from "./browser";
export const CONSENT_EVENT = "novi:advertising-consent";
export function advertisingChoice(): "granted" | "denied" | null {
  const value = document.cookie.split("; ").find((part) => part.startsWith("novi_ads_consent="))?.split("=")[1];
  return value === "granted" || value === "denied" ? value : null;
}
export function chooseAdvertising(value: "granted" | "denied") {
  document.cookie = `novi_ads_consent=${value}; Path=/; Max-Age=15552000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  if (value === "denied") {
    for (const name of ["_fbp", "_fbc"]) {
      const expired = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
      document.cookie = expired;
      document.cookie = `${expired}; Domain=${location.hostname}`;
    }
    browserAttribution();
  }
  window.dispatchEvent(new Event(CONSENT_EVENT));
}
export function subscribeAdvertising(listener: () => void) {
  window.addEventListener(CONSENT_EVENT, listener);
  return () => window.removeEventListener(CONSENT_EVENT, listener);
}
