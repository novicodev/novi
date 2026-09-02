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
      // packages/templates tienen RLS "public read" (using true) — visibles para anon/authed sin necesidad de service_role
      supabase.from("packages").select("id, name").order("name"),
      supabase.from("templates").select("id, name").order("name"),
    ]);

  const safeCustomers = customers ?? [];
  const safeOrders = orders ?? [];
  const safePackages = packages ?? [];
  const safeTemplates = templates ?? [];
  const hasNoCustomers = safeCustomers.length === 0;
  const hasNoOrders = safeOrders.length === 0;
  const hasNoPackages = safePackages.length === 0;
  const hasNoTemplates = safeTemplates.length === 0;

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

      {(hasNoCustomers || hasNoOrders || hasNoPackages || hasNoTemplates) && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30"
        >
          <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
            Creación directa requiere datos previos
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-700 dark:text-amber-300">
            {hasNoCustomers && <li>Sin clientes registrados.</li>}
            {hasNoOrders && <li>Sin órdenes registradas.</li>}
            {hasNoPackages && <li>Sin paquetes (revisa seed_catalog).</li>}
            {hasNoTemplates && <li>Sin plantillas (revisa seed_catalog).</li>}
          </ul>
          <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">
            {(hasNoCustomers || hasNoOrders) && (
              <>
                El flujo preferido es vía solicitud:{" "}
                <Link href="/admin/requests" className="font-medium underline hover:text-amber-900 dark:hover:text-amber-100">
                  Solicitudes
                </Link>{" "}
                → califica la solicitud →{" "}
                <span className="font-medium">Crear proyecto</span> (crea cliente, orden, proyecto y evento atómicamente).{" "}
              </>
            )}
            {hasNoCustomers && "O añade un cliente primero antes de usar este formulario. "}
            {hasNoOrders && hasNoCustomers === false && "Crea una orden para el cliente antes de usar este formulario. "}
            {(hasNoPackages || hasNoTemplates) && "Si paquetes/plantillas no cargan, verifica RLS (packages/templates tienen policy public read)."}
          </p>
        </div>
      )}

      <div className="rounded-lg border bg-white p-6 dark:bg-zinc-950 dark:border-zinc-800">
        <CreateProjectForm
          customers={safeCustomers}
          orders={safeOrders}
          packages={safePackages}
          templates={safeTemplates}
        />
      </div>
    </div>
  );
}