import Link from "next/link";
import { listServiceRequests } from "@/lib/actions/service-request-admin";

export const dynamic = "force-dynamic";

export default async function AdminRequestsPage({
  searchParams,
}: {
  searchParams?: Promise<{ filter?: string }>;
}) {
  const filter = searchParams ? (await searchParams).filter : undefined;
  const result = await listServiceRequests();
  if (!result.success) {
    if (result.code === "UNAUTHORIZED") {
      return (
        <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/30">
          <p className="text-sm font-medium text-amber-800 dark:text-amber-200">No autorizado — inicia sesion como admin.</p>
          <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">Tu sesion no tiene <code className="rounded bg-amber-100 px-1 py-0.5 dark:bg-amber-900">app_metadata.role = &apos;admin&apos;</code>. Si estas en local, logueate con <code className="rounded bg-amber-100 px-1 py-0.5">admin@novi.test</code> (pnpm seed:admin). Si estas contra Supabase hosteado, el admin de local no existe alli.</p>
          <p className="mt-2 text-xs text-muted-foreground">.env.local actual apunta a {process.env.NEXT_PUBLIC_SUPABASE_URL?.includes("127.0.0.1") ? "local" : "hosteado"} — verifica que coincida con donde creaste el usuario.</p>
        </div>
      );
    }
    return <p role="alert">No se pudieron cargar las solicitudes. ({result.code})</p>;
  }
  let requests = result.data as Array<{ id: string; public_ref: string; status: string; contact_name: string; event_type: string; created_at: string }>;
  const isPorCalificar = filter === "por-calificar";
  if (isPorCalificar) {
    requests = requests.filter((r) => r.status === "new" || r.status === "contacted");
  }
  return <div className="space-y-6"><div className="flex items-start justify-between gap-4"><div><h1 className="text-2xl font-semibold">Solicitudes</h1><p className="mt-1 text-sm text-zinc-500">Bandeja privada para calificar y comenzar producción manual.</p>{isPorCalificar && <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">Filtro: por calificar (new + contacted) — <Link href="/admin/requests" className="underline">ver todas</Link></p>}</div><Link href="/admin/requests/new" className="shrink-0 rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900">Nueva solicitud</Link></div>
    {requests.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-sm text-zinc-500">{isPorCalificar ? "No hay solicitudes por calificar." : "No hay solicitudes pendientes."}</p> : <div className="overflow-hidden rounded-lg border bg-white dark:border-zinc-800 dark:bg-zinc-950"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-3">Referencia</th><th className="p-3">Contacto</th><th className="p-3">Tipo</th><th className="p-3">Estado</th><th className="p-3">Acción</th></tr></thead><tbody>{requests.map((request) => <tr key={request.id} className="border-b last:border-0"><td className="p-3 font-mono">{request.public_ref}</td><td className="p-3">{request.contact_name}</td><td className="p-3">{request.event_type}</td><td className="p-3">{request.status}</td><td className="p-3"><Link className="underline" href={`/admin/requests/${request.id}`}>Ver detalle</Link></td></tr>)}</tbody></table></div>}</div>;
}
