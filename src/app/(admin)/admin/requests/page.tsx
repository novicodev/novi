import Link from "next/link";
import { listServiceRequests } from "@/lib/actions/service-request-admin";

export const dynamic = "force-dynamic";

export default async function AdminRequestsPage() {
  const result = await listServiceRequests();
  if (!result.success) return <p role="alert">No se pudieron cargar las solicitudes.</p>;
  const requests = result.data as Array<{ id: string; public_ref: string; status: string; contact_name: string; event_type: string; created_at: string }>;
  return <div className="space-y-6"><div><h1 className="text-2xl font-semibold">Solicitudes</h1><p className="mt-1 text-sm text-zinc-500">Bandeja privada para calificar y comenzar producción manual.</p></div>
    {requests.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-sm text-zinc-500">No hay solicitudes pendientes.</p> : <div className="overflow-hidden rounded-lg border bg-white dark:border-zinc-800 dark:bg-zinc-950"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-3">Referencia</th><th className="p-3">Contacto</th><th className="p-3">Tipo</th><th className="p-3">Estado</th><th className="p-3">Acción</th></tr></thead><tbody>{requests.map((request) => <tr key={request.id} className="border-b last:border-0"><td className="p-3 font-mono">{request.public_ref}</td><td className="p-3">{request.contact_name}</td><td className="p-3">{request.event_type}</td><td className="p-3">{request.status}</td><td className="p-3"><Link className="underline" href={`/admin/requests/${request.id}`}>Ver detalle</Link></td></tr>)}</tbody></table></div>}</div>;
}
