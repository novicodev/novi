import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/authorization";
import { LogoutButton } from "./LogoutButton";

export default async function AdminGroupLayout({ children }: { children: ReactNode }) {
  if (!(await requireAdmin())) notFound();

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-black">
      <header className="sticky top-0 z-40 border-b bg-white/80 backdrop-blur dark:bg-zinc-950/80 dark:border-zinc-800">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/admin/events" className="flex items-center gap-2">
            <span className="text-lg font-bold tracking-tight">Novi</span>
            <span className="rounded bg-zinc-900 px-1.5 py-0.5 text-xs font-medium text-white dark:bg-white dark:text-zinc-900">
              Admin
            </span>
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link
              href="/admin/events"
              className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Eventos
            </Link>
            <Link
              href="/"
              className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
            >
              Inicio
            </Link>
            <LogoutButton />
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-7xl">{children}</div>
    </div>
  );
}
