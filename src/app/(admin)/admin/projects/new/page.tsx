import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CreateProjectForm } from "./CreateProjectForm";

export const dynamic = "force-dynamic";

export default async function AdminNewProjectPage() {
  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return (
      <div className="rounded-lg border bg-white p-6 dark:bg-zinc-950 dark:border-zinc-800">
        <p className="text-sm text-zinc-500">
          Supabase no configurado. Define NEXT_PUBLIC_SUPABASE_URL y
          NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local.
        </p>
      </div>
    );
  }

  const [{ data: customers }, { data: orders }, { data: packages }, { data: templates }] =
    await Promise.all([
      supabase.from("customers").select("id, name").order("name"),
      supabase.from("orders").select("id, customer_id, package_id, status").order("created_at"),
      supabase.from("packages").select("id, name").order("name"),
      supabase.from("templates").select("id, name").order("name"),
    ]);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/projects"
          className="text-sm text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
        >
          ← Proyectos
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Crear proyecto</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          El flujo guiado crea el proyecto, su evento, el brief inicial y la
          entrada de auditoría en una sola transacción.
        </p>
      </div>

      <div className="rounded-lg border bg-white p-6 dark:bg-zinc-950 dark:border-zinc-800">
        <CreateProjectForm
          customers={customers ?? []}
          orders={orders ?? []}
          packages={packages ?? []}
          templates={templates ?? []}
        />
      </div>
    </div>
  );
}