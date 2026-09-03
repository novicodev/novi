"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const adminLinks = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/requests", label: "Solicitudes" },
  { href: "/admin/projects", label: "Proyectos" },
  { href: "/admin/organizers", label: "Accesos invitados" },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  function linkClass(href: string) {
    const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
    return active
      ? "rounded-md bg-muted px-3 py-2 font-medium text-foreground"
      : "rounded-md px-3 py-2 font-medium text-muted-foreground hover:bg-muted hover:text-foreground";
  }

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)]">
      <aside className="hidden w-56 shrink-0 border-r bg-white p-4 dark:bg-zinc-950 dark:border-zinc-800 sm:block">
        <nav className="flex flex-col gap-1 text-sm">
          {adminLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={linkClass(link.href)}
              aria-current={pathname === link.href || (link.href !== "/admin" && pathname.startsWith(link.href)) ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
          <span className="px-3 py-2 text-xs text-zinc-400">
            Plantillas y ajustes — próximamente
          </span>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 bg-zinc-50 p-4 sm:p-6 dark:bg-zinc-900/50">
        <nav aria-label="Secciones de administración" className="mb-5 flex gap-1 overflow-x-auto sm:hidden">
          {adminLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`shrink-0 text-sm ${linkClass(link.href)}`}
              aria-current={pathname === link.href || (link.href !== "/admin" && pathname.startsWith(link.href)) ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        {children}
      </main>
    </div>
  );
}
