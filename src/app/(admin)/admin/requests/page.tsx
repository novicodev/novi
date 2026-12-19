import Link from "next/link";
import { listServiceRequests } from "@/lib/actions/service-request-admin";
import { formatRelative } from "@/lib/human-time";

export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<string, string> = {
  new: "Nueva",
  contacted: "Contactada",
  qualified: "Calificada",
  converted: "Convertida",
  "in-production": "En producción",
  delivered: "Entregada",
  rejected: "Descartada",
};

const EVENT_LABELS: Record<string, string> = {
  boda: "Boda",
  xv: "XV años",
  cumpleanos: "Cumpleaños",
  "first-communion": "Primera Comunión", otro: "Otro evento",
};

function statusClass(status: string): string {
  if (status === "new" || status === "contacted") return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300";
  if (status === "qualified" || status === "in-production") return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300";
  if (status === "converted" || status === "delivered") return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300";
  return "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";
}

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
          <p className="text-sm font-medium text-amber-800 dark:text-amber-200">No tienes permisos para ver esta sección.</p>
          <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">Inicia sesión con una cuenta de administrador o solicita acceso al responsable de la cuenta.</p>
        </div>
      );
    }
    return <p role="alert">No se pudieron cargar las solicitudes. ({result.code})</p>;
  }
  let requests = result.data as Array<{ id: string; public_ref: string; status: string; contact_name: string; event_type: string; created_at: string; project_id?: string | null }>;
  const isPorCalificar = filter === "por-calificar";
  if (isPorCalificar) {
    requests = requests.filter((r) => r.status === "new" || r.status === "contacted");
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Solicitudes</h1>
          <p className="mt-1 text-sm text-zinc-500">Revisa las solicitudes recibidas y conviértelas en pedidos.</p>
          {isPorCalificar && <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">Mostrando solicitudes que requieren seguimiento — <Link href="/admin/requests" className="underline">ver todas</Link></p>}
        </div>
        <Link href="/admin/requests/new" className="inline-flex shrink-0 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">Nueva solicitud</Link>
      </div>
      <p className="text-xs text-zinc-500">{requests.length} solicitud{requests.length !== 1 ? "es" : ""} {isPorCalificar ? "por atender" : "en total"}</p>
      {requests.length === 0 ? <p className="rounded-xl border border-dashed p-8 text-sm text-zinc-500">{isPorCalificar ? "No hay solicitudes que requieran seguimiento." : "Aún no hay solicitudes."}</p> : <>
        <div className="grid gap-3 sm:hidden">
          {requests.map((request) => (
            <article key={request.id} className="rounded-xl border bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{request.contact_name}</p>
                  <p className="mt-1 font-mono text-xs text-zinc-500">{request.public_ref}</p>
                </div>
                <span className={`shrink-0 inline-flex rounded-full px-2 py-1 text-xs font-medium ${statusClass(request.status)}`}>{STATUS_LABELS[request.status] ?? request.status}</span>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-xs text-zinc-500">Evento</dt><dd className="mt-0.5">{EVENT_LABELS[request.event_type] ?? request.event_type}</dd></div>
                <div><dt className="text-xs text-zinc-500">Recibida</dt><dd className="mt-0.5 text-zinc-600 dark:text-zinc-400">{formatRelative(request.created_at)}</dd></div>
              </dl>
              <Link className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90" href={`/admin/requests/${request.id}`}>Ver detalle</Link>
              {request.status === "converted" && request.project_id && <Link className="mt-2 inline-flex w-full items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900" href={`/admin/projects/${request.project_id}`}>Ver pedido</Link>}
            </article>
          ))}
        </div>
        <div className="hidden overflow-x-auto rounded-xl border bg-white dark:border-zinc-800 dark:bg-zinc-950 sm:block">
          <table className="w-full min-w-[700px] text-sm"><thead><tr className="border-b bg-zinc-50 text-left dark:bg-zinc-900"><th className="p-3">Solicitud</th><th className="p-3">Contacto</th><th className="p-3">Evento</th><th className="p-3">Recibida</th><th className="p-3">Estado</th><th className="p-3">Acción</th></tr></thead><tbody>{requests.map((request) => <tr key={request.id} className="border-b last:border-0"><td className="p-3 font-mono text-xs">{request.public_ref}</td><td className="p-3 font-medium">{request.contact_name}</td><td className="p-3">{EVENT_LABELS[request.event_type] ?? request.event_type}</td><td className="p-3 text-xs text-zinc-500">{formatRelative(request.created_at)}</td><td className="p-3"><span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${statusClass(request.status)}`}>{STATUS_LABELS[request.status] ?? request.status}</span></td><td className="p-3"><span className="flex flex-wrap gap-x-3 gap-y-1"><Link className="font-medium text-primary underline-offset-4 hover:underline" href={`/admin/requests/${request.id}`}>Ver detalle</Link>{request.status === "converted" && request.project_id && <Link className="font-medium text-primary underline-offset-4 hover:underline" href={`/admin/projects/${request.project_id}`}>Ver pedido</Link>}</span></td></tr>)}</tbody></table>
        </div>
      </>}
    </div>
  );
}
