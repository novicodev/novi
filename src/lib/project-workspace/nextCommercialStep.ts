import { normalizeCopAmount } from "@/lib/payments/schemas";

export type CommercialStep = {
  reason: string;
  ctaLabel: string;
  destination: "pagos" | "activacion";
};

export type CommercialStepInput = {
  order: {
    id: string;
    customer_id: string;
    status: string;
    currency: string;
    total: unknown;
    deposit_amount: unknown;
    confirmed_addons: string[] | null;
    onboarding_payment_exception_reason: string | null;
  } | null;
  orderId: string | null;
  customerId: string | null;
  linkedRequests: { status: string }[];
  accessStatus: string | null;
  ready: boolean | null;
  paidAmount: number | null;
  readError?: string;
};

/** A recommendation is evidence for navigation only; activation revalidates on the server. */
export function nextCommercialStep(input: CommercialStepInput): CommercialStep | null {
  const review = (cause: string): CommercialStep => ({
    reason: `Por confirmar: ${cause}`,
    ctaLabel: "Revisar activación",
    destination: "activacion",
  });
  if (input.readError) return review(input.readError);
  if (input.ready === null) return review("condición comercial no disponible");
  const { order } = input;
  if (!order || order.id !== input.orderId || order.customer_id !== input.customerId) {
    return review("vínculo del pedido incompleto o incoherente");
  }
  if (order.status === "cancelled") return review("pedido cancelado");
  if (input.accessStatus !== null && !["active", "completed", "revoked"].includes(input.accessStatus)) {
    return review("estado del acceso desconocido");
  }
  // Existing historical access may be ready without priced scope. Do not invent a payment.
  if (input.ready && input.accessStatus !== null) return null;
  if (order.confirmed_addons === null || order.total === null || order.currency !== "COP") {
    return review("alcance o precio incompleto");
  }
  let threshold: number;
  try {
    const total = normalizeCopAmount(order.total);
    threshold = normalizeCopAmount(order.deposit_amount ?? total);
    if (threshold > total) return review("anticipo superior al total");
  } catch {
    return review("importe del pedido inválido");
  }
  if (!input.linkedRequests.some((r) => ["converted", "in-production", "delivered"].includes(r.status))) {
    return review("vínculo o estado de la solicitud por revisar");
  }
  if (input.ready) {
    return {
      reason: "Formulario pendiente de habilitar",
      ctaLabel: "Revisar activación",
      destination: "activacion",
    };
  }
  if (order.onboarding_payment_exception_reason !== null) {
    return review("excepción sin condición comercial vigente");
  }
  if (input.paidAmount === null || !Number.isSafeInteger(input.paidAmount) || input.paidAmount < 0) {
    return review("pagos confirmados no disponibles");
  }
  const missing = Math.max(threshold - input.paidAmount, 0);
  if (missing > 0) {
    const amount = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(missing);
    return { reason: `Falta ${amount} para iniciar`, ctaLabel: "Ver Pagos", destination: "pagos" };
  }
  return review("pago suficiente; revisar condición comercial y acceso");
}

export function requestCommercialReason(request: { status: string; project_id: string | null }): string | null {
  if (request.project_id) return null;
  if (request.status === "qualified") return "Pedido pendiente de confirmar";
  if (["converted", "in-production", "delivered"].includes(request.status)) return "Por confirmar: solicitud convertida sin proyecto vinculado";
  return null;
}
