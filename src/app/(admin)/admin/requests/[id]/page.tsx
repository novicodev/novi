import Link from "next/link";
import { notFound } from "next/navigation";
import { getServiceRequest } from "@/lib/actions/service-request-admin";
import { getRequestIntakeSummary } from "@/lib/actions/request-intake-admin";
import { productionDefinition } from "@/lib/onboarding/production";
import { REQUEST_INTAKE_INPUTS } from "@/lib/onboarding/request-intake";
import { RequestActions } from "../RequestActions";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { COMMERCIAL_ADDONS } from "@/lib/commercial/addons";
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
    requested_package_id?: string | null;
    requested_addons?: string[];
    intake_state?: string | null;
    catalog_design_id?: string | null;
    created_at: string;
    updated_at: string;
  };
  const intake = await getRequestIntakeSummary(id);
  const labels = new Map(productionDefinition(request.event_type, REQUEST_INTAKE_INPUTS).sections.flatMap((section) => section.fields.map((field) => [field.id, field.label] as const)));
  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/admin/requests" className="text-sm underline">
        ← Solicitudes
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">{request.public_ref}</h1>
        <p className="mt-1 text-sm text-zinc-500">Solicitud recibida {formatRelative(request.created_at)} · {STATUS_LABELS[request.status] ?? request.status}</p>
      </div>
      <RequestActions
        id={id}
        status={request.status}
        projectId={request.project_id}
        contactName={request.contact_name}
        contactChannel={request.contact_channel}
        contactValue={request.contact_value}
        eventType={request.event_type}
        eventDate={request.event_date}
        requestedAddons={request.requested_addons}
        intakeState={request.intake_state}
        catalogDesignId={request.catalog_design_id}
        expectedUpdatedAt={request.updated_at}
        intakeRevision={intake?.revision}
      >
        <dl className="grid gap-4 break-words text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium">Cliente y contacto</dt>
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
          <div><dt className="font-medium">Diseño elegido</dt><dd>{getPortfolioFamily(request.catalog_design_id ?? "")?.name ?? "Por definir"}</dd></div>
          <div><dt className="font-medium">Extras solicitados</dt><dd>{COMMERCIAL_ADDONS.filter((addon) => request.requested_addons?.includes(addon.id)).map((addon) => addon.name).join(" · ") || "Sin extras"}</dd></div>
          {request.internal_notes && <div className="sm:col-span-2"><dt className="font-medium">Notas internas registradas</dt><dd className="whitespace-pre-wrap">{request.internal_notes}</dd></div>}
        </dl>
      </RequestActions>
      {intake && <section className="space-y-4 rounded-lg border p-4"><h2 className="font-semibold">Información para producción</h2><p className="text-sm">Intake: {intake.status} · Caducidad: {intake.expiresAt.slice(0, 10)}</p><dl className="space-y-3 text-sm">{Object.entries(intake.answers).filter(([key]) => key !== "type").map(([key, value]) => <div key={key}><dt className="font-medium">{labels.get(key) ?? key}</dt><dd className="whitespace-pre-wrap break-words">{typeof value === "boolean" ? value ? "Sí" : "No" : String(value)}</dd></div>)}</dl><ul>{intake.assets.map((asset, index) => <li key={index}>{asset.url ? <a href={asset.url} className="underline">{asset.filename}</a> : asset.filename} · {asset.alt}</li>)}</ul></section>}

    </div>
  );
}
