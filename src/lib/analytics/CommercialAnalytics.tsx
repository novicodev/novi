"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { browserAttribution, flushPublicEvents, trackPublicEvent } from "./browser";

export function CommercialAnalytics() {
  const pathname = usePathname();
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
