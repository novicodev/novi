import { AttributionSchema, ATTRIBUTION_KEYS } from "@/lib/analytics/contracts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getServiceRequest } from "@/lib/actions/service-request-admin";
import { getRequestIntakeSummary } from "@/lib/actions/request-intake-admin";
import { productionDefinition } from "@/lib/onboarding/production";
import { REQUEST_INTAKE_INPUTS } from "@/lib/onboarding/request-intake";
import { RequestActions } from "../RequestActions";
import { RequestQuoteSchema } from "@/lib/commercial/quote";
import { buttonVariants } from "@/components/ui/button";
import { formatEventHeadline } from "@/lib/orders/orderHeader";
import { completePhone } from "@/lib/forms/phone";
import { whatsappUrl } from "@/lib/organizer/guests";
import { formatAddonPrice } from "@/lib/commercial/addons";
import { cn } from "@/lib/utils";
import { formatRelative } from "@/lib/human-time";

export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<string, string> = { new: "Nueva", contacted: "Contactada", qualified: "Calificada", converted: "Convertida", "in-production": "En producción", delivered: "Entregada", rejected: "Descartada" };
const EVENT_LABELS: Record<string, string> = { boda: "Boda", xv: "XV años", cumpleanos: "Cumpleaños", "first-communion": "Primera Comunión", otro: "Otro evento" };

export default async function AdminRequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getServiceRequest(id);
  if (!result.success) notFound();
  const request = result.data as {
    attribution?: unknown;
    commercial_snapshot?: unknown;
    source?: string | null;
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
  const attribution = AttributionSchema.safeParse(request.attribution);
  const parsedQuote = RequestQuoteSchema.safeParse(request.commercial_snapshot);
  const quote = parsedQuote.success ? parsedQuote.data : null;
  const intake = await getRequestIntakeSummary(id);
  const labels = new Map(productionDefinition(request.event_type, REQUEST_INTAKE_INPUTS).sections.flatMap((section) => section.fields.map((field) => [field.id, field.label] as const)));
  const client = request.contact_name.trim().split(/\s+/)[0];
  const contactUrl = request.contact_channel === "whatsapp" ? whatsappUrl(completePhone(request.contact_value) ?? request.contact_value) : `mailto:${request.contact_value}`;
  // The public form puts the design ahead of the client's own words; the order below already shows it.
  const message = quote ? request.message?.replace(/^Diseño elegido: [^\n]*(\n+|$)/, "") : request.message;
  return (
    <div className="max-w-5xl space-y-6">
      <Link href="/admin/requests" className="block w-fit text-sm underline">
        ← Solicitudes
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold">{request.contact_name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{formatEventHeadline(request.event_type, request.event_date ?? null)} · Solicitud recibida {formatRelative(request.created_at)} · {STATUS_LABELS[request.status] ?? request.status}</p>
          {message && <p className="mt-3 max-w-[60ch] whitespace-pre-wrap break-words">{request.source === "admin" ? message.trim() : `«${message.trim()}»`}</p>}
        </div>
        {contactUrl && <a href={contactUrl} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline" }), "min-h-11 px-4")}>Escribir a {client} por {request.contact_channel === "whatsapp" ? "WhatsApp" : "correo"}</a>}
        {!contactUrl && <p className="text-sm">WhatsApp: {request.contact_value}</p>}
      </div>
      <RequestActions
        id={id}
        status={request.status}
        projectId={request.project_id}
        contactName={request.contact_name}
        contactChannel={request.contact_channel}
        contactValue={request.contact_value}
        quote={quote}
        requestedAddons={request.requested_addons}
        catalogDesignId={request.catalog_design_id}
        expectedUpdatedAt={request.updated_at}
        intakeRevision={intake?.revision}
      >
        <dl className="grid gap-4 break-words text-sm sm:grid-cols-2">
          <div><dt className="font-medium">Referencia</dt><dd>{request.public_ref}</dd></div>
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
          <div><dt className="font-medium">Diseño elegido</dt><dd>{quote ? `${quote.design.name} · ${quote.variant.name}` : "Por confirmar"}</dd></div>
          <div><dt className="font-medium">Extras solicitados</dt><dd>{quote ? quote.addons.map((addon) => addon.name).join(" · ") || "Sin extras" : "Por confirmar"}</dd></div>
          <div><dt className="font-medium">Total cotizado</dt><dd>{quote ? `${formatAddonPrice(quote.total)} ${quote.currency}` : "Por confirmar"}</dd></div>
          {request.source && <div><dt className="font-medium">Origen</dt><dd>{request.source}</dd></div>}
          {attribution.success && ATTRIBUTION_KEYS.map((key) => attribution.data[key] && <div key={key}><dt className="font-medium">{key}</dt><dd>{attribution.data[key]}</dd></div>)}
          {request.internal_notes && <div className="sm:col-span-2"><dt className="font-medium">Notas internas registradas</dt><dd className="whitespace-pre-wrap">{request.internal_notes}</dd></div>}
        </dl>
      </RequestActions>
      {intake && <section className="space-y-4 rounded-lg border p-4"><h2 className="font-semibold">Información para producción</h2><p className="text-sm">Intake: {intake.status} · Caducidad: {intake.expiresAt.slice(0, 10)}</p><dl className="space-y-3 text-sm">{Object.entries(intake.answers).filter(([key]) => key !== "type").map(([key, value]) => <div key={key}><dt className="font-medium">{labels.get(key) ?? key}</dt><dd className="whitespace-pre-wrap break-words">{typeof value === "boolean" ? value ? "Sí" : "No" : String(value)}</dd></div>)}</dl><ul>{intake.assets.map((asset, index) => <li key={index}>{asset.url ? <a href={asset.url} className="underline">{asset.filename}</a> : asset.filename} · {asset.alt}</li>)}</ul></section>}

    </div>
  );
}
