import Link from "next/link";
import { notFound } from "next/navigation";
import { getServiceRequest } from "@/lib/actions/service-request-admin";
import { RequestActions } from "../RequestActions";

export const dynamic = "force-dynamic";

export default async function AdminRequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getServiceRequest(id);
  if (!result.success) notFound();
  const request = result.data as { public_ref: string; status: string; contact_name: string; contact_channel: string; contact_value: string; event_type: string; event_date?: string | null; message?: string | null; internal_notes?: string | null; event_id?: string | null };
  return <div className="max-w-2xl space-y-6"><Link href="/admin/requests" className="text-sm underline">← Solicitudes</Link><div><h1 className="text-2xl font-semibold">{request.public_ref}</h1><p className="mt-1 text-sm text-zinc-500">Detalle privado de la solicitud.</p></div><dl className="grid gap-3 rounded-lg border bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-950"><div><dt className="font-medium">Contacto</dt><dd>{request.contact_name} · {request.contact_channel}: {request.contact_value}</dd></div><div><dt className="font-medium">Tipo y fecha</dt><dd>{request.event_type}{request.event_date ? ` · ${request.event_date}` : ""}</dd></div><div><dt className="font-medium">Brief</dt><dd className="whitespace-pre-wrap">{request.message || "Sin brief adicional."}</dd></div></dl><RequestActions id={id} status={request.status} eventId={request.event_id} /></div>;
}
