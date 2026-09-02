import Link from "next/link";
import { notFound } from "next/navigation";
import { getServiceRequest } from "@/lib/actions/service-request-admin";
import { RequestActions } from "../RequestActions";
import { createClient } from "@/lib/supabase/server";
import { formatRelative } from "@/lib/human-time";

export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<string, string> = { new: "Nueva", contacted: "Contactada", qualified: "Calificada", converted: "Convertida", "in-production": "En producción", delivered: "Entregada", rejected: "Descartada" };
const EVENT_LABELS: Record<string, string> = { boda: "Boda", xv: "XV años", cumpleanos: "Cumpleaños", otro: "Otro evento" };

export default async function AdminRequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getServiceRequest(id);
  if (!result.success) notFound();
  const request = result.data as {
    public_ref: string;
    status: string;
    contact_name: string;
    contact_channel: string;
    contact_value: string;
    event_type: string;
    event_date?: string | null;
    message?: string | null;
    internal_notes?: string | null;
    event_id?: string | null;
    project_id?: string | null;
    created_at: string;
  };
  const supabase = await createClient();
  const [{ data: packages }, { data: mappings }] = await Promise.all([
    supabase.from("packages").select("id, name, price, capabilities").order("name"),
    supabase.from("package_templates").select("package_id, template_id, templates(name)"),
  ]);
  const templateMappings = (mappings ?? []).map((m) => {
    const template = Array.isArray(m.templates) ? m.templates[0] : m.templates;
    return { packageId: m.package_id, templateId: m.template_id, templateName: template?.name ?? "Plantilla" };
  });
  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/admin/requests" className="text-sm underline">
        ← Solicitudes
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">{request.public_ref}</h1>
        <p className="mt-1 text-sm text-zinc-500">Solicitud recibida {formatRelative(request.created_at)} · {STATUS_LABELS[request.status] ?? request.status}</p>
      </div>
      <dl className="grid gap-3 rounded-lg border bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-950">
        <div>
          <dt className="font-medium">Contacto</dt>
          <dd>
            {request.contact_name} · {request.contact_channel === "whatsapp" ? "WhatsApp" : "Correo electrónico"}: {request.contact_value}
          </dd>
        </div>
        <div>
          <dt className="font-medium">Tipo y fecha</dt>
          <dd>
            {EVENT_LABELS[request.event_type] ?? request.event_type}
            {request.event_date ? ` · ${request.event_date}` : ""}
          </dd>
        </div>
        <div>
          <dt className="font-medium">Mensaje comercial</dt>
          <dd className="whitespace-pre-wrap">{request.message || "Sin información adicional."}</dd>
        </div>
      </dl>
      <h2 className="text-sm font-semibold">Siguiente paso</h2>
      <RequestActions
        id={id}
        status={request.status}
        projectId={request.project_id}
        contactName={request.contact_name}
        packages={packages ?? []}
        mappings={templateMappings}
        contactChannel={request.contact_channel}
        contactValue={request.contact_value}
        eventType={request.event_type}
        eventDate={request.event_date}
      />
    </div>
  );
}
