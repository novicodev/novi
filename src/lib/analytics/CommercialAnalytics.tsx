"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { advertisingChoice, refreshAdvertising, subscribeAdvertising, suspendAdvertising } from "./advertising-choice";
import { publicAnalyticsPath } from "./AdvertisingConsent";
import { revokePixelConsent, trackPageView } from "./pixel";
import { browserAttribution, flushPublicEvents, trackPublicEvent } from "./browser";

export function CommercialAnalytics() {
  const pathname = usePathname();
  const consent = useSyncExternalStore(subscribeAdvertising, advertisingChoice, () => null);
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") void refreshAdvertising(); };
    const storage = (event: StorageEvent) => { if (event.key?.startsWith("novi:privacy") || event.key === "novi:pending-advertising-refusal") { suspendAdvertising(); void refreshAdvertising(); } };
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", storage);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.removeEventListener("focus", refresh); window.removeEventListener("storage", storage); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  useEffect(() => {
    if (consent !== "granted") revokePixelConsent();
    if (consent === "granted" && publicAnalyticsPath(pathname)) {
      trackPageView();
      // Save the arrival's ad click as soon as it is allowed, before a full page load loses it.
      browserAttribution();
    }
  }, [pathname, consent]);
  const lastPath = useRef<string | null>(null);
  useEffect(() => {
    if (lastPath.current === pathname || pathname.startsWith("/admin") || pathname.startsWith("/start")) return;
    lastPath.current = pathname;
    browserAttribution();
    void flushPublicEvents();
    const occurrenceId = crypto.randomUUID();
    if (pathname === "/invitaciones") trackPublicEvent({ name: "ViewCatalog", occurrenceId, payload: {} });
    const parts = pathname.split("/");
    const family = parts[1] === "invitaciones" ? getPortfolioFamily(parts[2]) : undefined;
    if (family && parts.length === 3) trackPublicEvent({ name: "ViewDesign", occurrenceId, payload: { designId: family.slug } });
  }, [pathname]);
  return null;
}
