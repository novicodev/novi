"use server";

import { cache } from "react";
import { z } from "zod";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { readOrderProject } from "@/lib/orders/orderReads";
import { calculateProjectPaymentSummary } from "./calculateProjectPaymentSummary";
import {
  normalizeCopAmount,
  PaymentMethodSchema,
  PaymentSourceSchema,
  PaymentStatusSchema,
  PaymentTypeSchema,
  ProjectIdSchema,
  ProjectIdsSchema,
} from "./schemas";
import type { PaymentResult, ProjectPayment, ProjectPaymentSummary } from "./types";

const PaymentRowSchema = z.object({
  id: z.uuid(),
  project_id: z.uuid(),
  amount: z.unknown(),
  payment_type: PaymentTypeSchema,
  method: PaymentMethodSchema,
  status: PaymentStatusSchema,
  paid_at: z.string().nullable(),
  reference: z.string().nullable(),
  notes: z.string().nullable(),
  source: PaymentSourceSchema,
  receipt_asset_id: z.uuid().nullable(),
  receipt_purpose: z.literal("payment_receipt"),
  created_by_user_id: z.uuid().nullable(),
  revision: z.number().int().nonnegative(),
  created_at: z.string(),
});

function toProjectPayment(value: unknown): ProjectPayment {
  const row = PaymentRowSchema.parse(value);
  const amount = normalizeCopAmount(row.amount);
  if (amount === 0) throw new Error("Un pago debe tener un importe positivo");
  return {
    id: row.id,
    projectId: row.project_id,
    amount,
    paymentType: row.payment_type,
    method: row.method,
    status: row.status,
    paidAt: row.paid_at,
    reference: row.reference,
    notes: row.notes,
    source: row.source,
    receiptAssetId: row.receipt_asset_id,
    createdByUserId: row.created_by_user_id,
    revision: row.revision,
    createdAt: row.created_at,
  };
}

function configurationError<T>(): PaymentResult<T> {
  return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
}

async function requirePaymentsAdmin<T>(): Promise<PaymentResult<T> | null> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: "UNAUTHORIZED" };
  return null;
}

function orderTotal(order: { total: unknown; currency: string } | null | undefined): number | null {
  if (!order || order.currency !== "COP") throw new Error("Precio del proyecto no encontrado");
  return order.total === null ? null : normalizeCopAmount(order.total);
}

async function getProjectTotals(projectIds: readonly string[]): Promise<PaymentResult<Map<string, number | null>>> {
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return configurationError();
  }

  const { data, error } = await supabase
    .from("projects")
    .select("id, orders(total, currency)")
    .in("id", projectIds);
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };

  const totals = new Map<string, number | null>();
  try {
    for (const project of data ?? []) {
      const row = project as { id: string; orders: { total: unknown; currency: string } | { total: unknown; currency: string }[] | null };
      totals.set(row.id, orderTotal(Array.isArray(row.orders) ? row.orders[0] : row.orders));
    }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Invalid project total", code: "DB_ERROR" };
  }

  return { success: true, data: totals };
}

async function getPaymentsForProjectIds(projectIds: readonly string[]): Promise<PaymentResult<ProjectPayment[]>> {
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return configurationError();
  }

  const { data, error } = await supabase
    .from("project_payments")
    .select("id, project_id, amount, payment_type, method, status, paid_at, reference, notes, source, receipt_asset_id, receipt_purpose, created_by_user_id, revision, created_at")
    .in("project_id", projectIds)
    .order("paid_at", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };

  try {
    return { success: true, data: (data ?? []).map(toProjectPayment) };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Invalid payment data", code: "DB_ERROR" };
  }
}

/** One project's total, from the row the order page already read. */
async function readProjectTotal(projectId: string): Promise<PaymentResult<number | null>> {
  const { data: project, error } = await readOrderProject(projectId);
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };
  if (!project) return { success: false, error: "Proyecto no encontrado", code: "NOT_FOUND" };
  try {
    return { success: true, data: orderTotal(project.orders) };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Invalid project total", code: "DB_ERROR" };
  }
}

/** Pagos needs both the history and the summary: one read per render. */
const readProjectPayments = cache((projectId: string) => getPaymentsForProjectIds([projectId]));

export async function getProjectPayments(projectId: string): Promise<PaymentResult<ProjectPayment[]>> {
  const denied = await requirePaymentsAdmin<ProjectPayment[]>();
  if (denied) return denied;
  if (!ProjectIdSchema.safeParse(projectId).success) {
    return { success: false, error: "Proyecto inválido", code: "VALIDATION_ERROR" };
  }

  const [total, payments] = await Promise.all([readProjectTotal(projectId), readProjectPayments(projectId)]);
  return total.success ? payments : total;
}

export async function getProjectPaymentSummary(projectId: string): Promise<PaymentResult<ProjectPaymentSummary>> {
  const denied = await requirePaymentsAdmin<ProjectPaymentSummary>();
  if (denied) return denied;
  if (!ProjectIdSchema.safeParse(projectId).success) {
    return { success: false, error: "Proyecto inválido", code: "VALIDATION_ERROR" };
  }

  const [total, payments] = await Promise.all([readProjectTotal(projectId), readProjectPayments(projectId)]);
  if (!total.success) return total;
  if (!payments.success) return payments;
  return { success: true, data: calculateProjectPaymentSummary(total.data, payments.data) };
}

/** Fetch every requested project's summary with two bounded queries, never N+1. */
export async function getProjectPaymentSummaries(projectIds: unknown): Promise<PaymentResult<Map<string, ProjectPaymentSummary>>> {
  const denied = await requirePaymentsAdmin<Map<string, ProjectPaymentSummary>>();
  if (denied) return denied;
  const parsed = ProjectIdsSchema.safeParse(projectIds);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message, code: "VALIDATION_ERROR" };

  const totals = await getProjectTotals(parsed.data);
  if (!totals.success) return totals;
  if (totals.data.size !== parsed.data.length) return { success: false, error: "Proyecto no encontrado", code: "NOT_FOUND" };

  const payments = await getPaymentsForProjectIds(parsed.data);
  if (!payments.success) return payments;
  const paymentsByProject = new Map<string, ProjectPayment[]>();
  for (const payment of payments.data) {
    const rows = paymentsByProject.get(payment.projectId) ?? [];
    rows.push(payment);
    paymentsByProject.set(payment.projectId, rows);
  }

  const summaries = new Map<string, ProjectPaymentSummary>();
  for (const projectId of parsed.data) {
    summaries.set(projectId, calculateProjectPaymentSummary(totals.data.get(projectId) ?? null, paymentsByProject.get(projectId) ?? []));
  }
  return { success: true, data: summaries };
}

/** Dashboard-only partial results: malformed historical rows affect their project only. */
export async function getDashboardPaymentSummaries(projectIds: unknown): Promise<PaymentResult<Map<string, PaymentResult<ProjectPaymentSummary>>>> {
  const denied = await requirePaymentsAdmin<Map<string, PaymentResult<ProjectPaymentSummary>>>();
  if (denied) return denied;
  const parsed = ProjectIdsSchema.safeParse(projectIds);
  if (!parsed.success) return { success: false, error: "Proyectos inválidos", code: "VALIDATION_ERROR" };
  try {
    const db = createServiceRoleClient();
    const [projects, payments] = await Promise.all([
      db.from("projects").select("id, orders(total, currency)", { count: "exact" }).in("id", parsed.data),
      db.from("project_payments").select("*", { count: "exact" }).in("project_id", parsed.data),
    ]);
    if (projects.error || payments.error || projects.count !== projects.data?.length || payments.count !== payments.data?.length) {
      return { success: false, error: "Lectura financiera no disponible o parcial", code: "DB_ERROR" };
    }
    const results = new Map<string, PaymentResult<ProjectPaymentSummary>>();
    for (const id of parsed.data) {
      try {
        const project = projects.data?.find((p) => p.id === id);
        const joined = project?.orders;
        const order = Array.isArray(joined) ? joined[0] : joined;
        if (!order || order.currency !== "COP") throw new Error("Información comercial incompleta");
        const total = order.total === null ? null : normalizeCopAmount(order.total);
        const rows = (payments.data ?? []).filter((p) => p.project_id === id).map(toProjectPayment);
        results.set(id, { success: true, data: calculateProjectPaymentSummary(total, rows) });
      } catch {
        results.set(id, { success: false, error: "Información comercial incompleta o inválida", code: "DB_ERROR" });
      }
    }
    return { success: true, data: results };
  } catch {
    return { success: false, error: "Lectura financiera no disponible", code: "DB_ERROR" };
  }
}
