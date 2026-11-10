"use server";

import { requireAdminGate } from "@/lib/auth/admin-gate";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { getDashboardPaymentSummaries } from "@/lib/payments/queries";
import { ProjectIdsSchema } from "@/lib/payments/schemas";
import { nextCommercialStep, type CommercialStep, type CommercialStepInput } from "@/lib/project-workspace/nextCommercialStep";

type ProjectEvidence = {
  id: string;
  order_id: string | null;
  customer_id: string | null;
  orders: CommercialStepInput["order"];
  service_requests: { status: string }[];
  project_onboarding_access: { status: string } | null;
};
type Result = { success: true; data: Record<string, CommercialStep>; warnings?: string[] } | { success: false; error: string };

/** Admin-only, bounded reads. No payment, access or grant mutations. */
export async function getDashboardCommercialSteps(projectIds: unknown): Promise<Result> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: "Autorización de administrador requerida" };
  const parsed = ProjectIdsSchema.safeParse(projectIds);
  if (!parsed.success) return { success: false, error: "Proyectos por revisar" };
  try {
    const db = createServiceRoleClient();
    const [rows, summaries] = await Promise.all([
      db.from("projects").select("id, order_id, customer_id, orders(id, customer_id, status, currency, total, deposit_amount, confirmed_addons, onboarding_payment_exception_reason), service_requests(status), project_onboarding_access(status)").in("id", parsed.data),
      getDashboardPaymentSummaries(parsed.data),
    ]);
    if (rows.error || !rows.data) {
      return { success: false, error: "No disponible: pedido, solicitud o acceso no pudieron consultarse" };
    }
    const steps: Record<string, CommercialStep> = {};
    const projects = rows.data as unknown as ProjectEvidence[];
    const missing = parsed.data.filter((id) => !projects.some((p) => p.id === id));
    for (const id of missing) steps[id] = { reason: "Por confirmar: información comercial no disponible", ctaLabel: "Revisar activación", destination: "activacion" };
    // The existing readiness predicate is scalar; bound concurrent calls to ten.
    for (let offset = 0; offset < projects.length; offset += 10) {
      await Promise.all(projects.slice(offset, offset + 10).map(async (p) => {
        let ready: boolean | null = null;
        try {
          const result = await db.rpc("onboarding_commercial_ready", { p_project_id: p.id });
          if (!result.error && typeof result.data === "boolean") ready = result.data;
        } catch { /* Unavailable is reviewable, never equivalent to false. */ }
        const summary = summaries.success ? summaries.data.get(p.id) : undefined;
        const step = nextCommercialStep({
          order: p.orders, orderId: p.order_id, customerId: p.customer_id,
          linkedRequests: p.service_requests, accessStatus: p.project_onboarding_access?.status ?? null,
          ready, paidAmount: summary?.success ? summary.data.paidAmount : null,
          readError: !summaries.success ? "pagos confirmados no disponibles" : summary?.success ? undefined : "información comercial incompleta",
        });
        if (step) steps[p.id] = step;
      }));
    }
    return { success: true, data: steps, warnings: missing.length ? ["No disponible: consulta comercial parcial"] : [] };
  } catch {
    return { success: false, error: "No disponible: no se pudo consultar la condición comercial" };
  }
}
