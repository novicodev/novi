"use client";

import Link, { useLinkStatus } from "next/link";
import { useLayoutEffect, useRef } from "react";
import site from "@/components/landing/site.module.css";
import styles from "./catalog.module.css";

export type CatalogFilter = { href: string; label: string; detail?: string; current: boolean };

/** Marks its link while the new results arrive, so the bar answers the tap right away. */
function Pending() {
  const { pending } = useLinkStatus();
  return <span hidden data-pending={pending ? "" : undefined} />;
}

/**
 * Bar with the filters of the catalog, which stays at the top while its results
 * go by. They are links: without JavaScript they open the same page filtered.
 */
export function CatalogFilters({ events, lines }: { events: CatalogFilter[]; lines: CatalogFilter[] }) {
  const bar = useRef<HTMLDivElement>(null), restarts = useRef(false);
  const chosen = [...events, ...lines].filter(({ current }) => current).map(({ href }) => href).join(" ");

  const resultsTop = () => bar.current!.nextElementSibling!.getBoundingClientRect().top - bar.current!.offsetHeight;
  // Filtering from further down shows the new results from the first one; from the top of the page nothing moves.
  const remember = () => { restarts.current = resultsTop() < 4; };
  useLayoutEffect(() => {
    if (!restarts.current) return;
    restarts.current = false;
    window.scrollTo({ top: window.scrollY + resultsTop(), behavior: "instant" });
  }, [chosen]);

  const links = (filters: CatalogFilter[]) => filters.map(({ href, label, detail, current }) => (
    <Link key={href} href={href} aria-current={current ? "page" : undefined} scroll={false} onNavigate={remember}>{label}{detail && <> <small>{detail}</small></>}<Pending /></Link>
  ));
  return (
    <div ref={bar} className={styles.bar}>
      <div className={`${site.container} ${styles.barInner}`}>
        <nav aria-label="Filtrar por celebración" className={styles.events}>{links(events)}</nav>
        {lines.length > 0 && <nav aria-label="Filtrar por línea" className={styles.lines}>{links(lines)}</nav>}
      </div>
    </div>
  );
}
