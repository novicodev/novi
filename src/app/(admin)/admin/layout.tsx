import type { ReactNode } from "react";
import Link from "next/link";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[calc(100vh-3.5rem)]">
      <aside className="hidden w-56 shrink-0 border-r bg-white p-4 dark:bg-zinc-950 dark:border-zinc-800 sm:block">
        <nav className="flex flex-col gap-1 text-sm">
           <Link
             href="/admin/events"
            className="rounded-md bg-zinc-900 px-3 py-2 font-medium text-white dark:bg-white dark:text-zinc-900"
          >
             Eventos
           </Link>
            <Link href="/admin/requests" className="rounded-md px-3 py-2 font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900">Solicitudes</Link>
            <Link href="/admin/projects" className="rounded-md px-3 py-2 font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900">Proyectos</Link>
          <span className="px-3 py-2 text-xs text-zinc-400">
            Plantillas y ajustes — próximamente
          </span>
        </nav>
      </aside>
      <main className="flex-1 bg-zinc-50 p-4 sm:p-6 dark:bg-zinc-900/50">
        {children}
      </main>
    </div>
  );
}
