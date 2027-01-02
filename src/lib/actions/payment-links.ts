"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { paymentLinkHash, paymentLinkToken, paymentPath } from "@/lib/payments/paymentLink";
import type { PaymentResult, WompiPanel } from "@/lib/payments/types";
import { WompiTransactionIdSchema } from "@/lib/payments/wompi/client";
import { legalSeller } from "@/lib/legal/seller";
import { wompiConfig } from "@/lib/payments/wompi/config";
import { syncWompiTransaction } from "@/lib/payments/wompi/sync";
import { createServiceRoleClient } from "@/lib/supabase/server";

const AttemptSchema = z.object({
  id: z.uuid(), amount: z.coerce.number(), payment_type: z.enum(["deposit", "balance", "full"]),
  status: z.enum(["created", "pending", "approved", "declined", "voided", "error", "review"]),
  external_id: z.string().nullable(), reported_amount_in_cents: z.coerce.number().nullable(), created_at: z.string(),
});

const fail = <T>(code: Extract<PaymentResult<T>, { success: false }>["code"], error: string): PaymentResult<T> => ({ success: false, code, error });

/** Null while Wompi is off: the order page then shows and reads nothing about it. */
export async function getWompiPanel(projectId: string): Promise<PaymentResult<WompiPanel | null>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return fail("UNAUTHORIZED", gate.error);
  if (!z.uuid().safeParse(projectId).success) return fail("VALIDATION_ERROR", "Proyecto inválido");
  try {
    const config = wompiConfig();
    if (!config) return { success: true, data: null };
    const db = createServiceRoleClient();
    const [link, due, attempts] = await Promise.all([
      db.from("project_payment_links").select("version, token_hash").eq("project_id", projectId).maybeSingle(),
      db.rpc("project_payment_due", { p_project_id: projectId }).maybeSingle(),
      db.from("project_payment_attempts").select("id, amount, payment_type, status, external_id, reported_amount_in_cents, created_at")
        .eq("project_id", projectId).order("created_at", { ascending: false }).limit(10),
    ]);
    const rows = z.array(AttemptSchema).safeParse(attempts.data);
    if (link.error || due.error || attempts.error || !rows.success) return fail("DB_ERROR", "No pudimos leer el cobro con Wompi. Recarga la página.");
    const owed = due.data as { payable: boolean; amount: unknown } | null;
    const version = (link.data?.version as number | undefined) ?? 0;
    // A link issued with another server secret can no longer be shown, only replaced.
    const current = version > 0 && paymentLinkHash(projectId, version) === link.data?.token_hash;
    return { success: true, data: {
      test: config.environment === "sandbox", legalReady: legalSeller() !== null, version, payable: owed?.payable === true, due: Number(owed?.amount ?? 0),
      url: current ? `${config.siteUrl}${paymentPath(paymentLinkToken(projectId, version))}` : null,
      attempts: rows.data.map((row) => ({ id: row.id, amount: row.amount, paymentType: row.payment_type, status: row.status, transactionId: row.external_id,
        reportedAmount: row.reported_amount_in_cents === null ? null : row.reported_amount_in_cents / 100, createdAt: row.created_at })),
    } };
  } catch {
    return fail("CONFIGURATION_ERROR", "No pudimos leer el cobro con Wompi. Recarga la página.");
  }
}

const IssueSchema = z.object({ projectId: z.uuid(), expectedVersion: z.number().int().nonnegative() }).strict();

/** Creates the link, or replaces it: the previous one stops working at once. */
export async function issuePaymentLink(input: unknown): Promise<PaymentResult<{ version: number }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return fail("UNAUTHORIZED", gate.error);
  const parsed = IssueSchema.safeParse(input);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Recarga la página e inténtalo de nuevo");
  if (!wompiConfig()) return fail("CONFIGURATION_ERROR", "El cobro con Wompi está apagado");
  const { projectId, expectedVersion } = parsed.data;
  try {
    const { data, error } = await createServiceRoleClient().rpc("issue_payment_link", {
      p_project_id: projectId, p_expected_version: expectedVersion, p_token_hash: paymentLinkHash(projectId, expectedVersion + 1), p_actor_user_id: gate.data.user_id,
    });
    if (error?.message.includes("Payment link changed")) return fail("CONFLICT", "El enlace cambió en otra pantalla. Recarga la página.");
    if (error?.message.includes("Order not payable")) return fail("VALIDATION_ERROR", "Confirma primero el pedido, su precio y sus extras.");
    if (error || typeof data !== "number") return fail("DB_ERROR", "No pudimos crear el enlace. Reintenta.");
    revalidatePath(`/admin/projects/${projectId}`);
    return { success: true, data: { version: data } };
  } catch {
    return fail("CONFIGURATION_ERROR", "No pudimos crear el enlace. Reintenta.");
  }
}

const CheckSchema = z.object({ projectId: z.uuid(), transactionId: WompiTransactionIdSchema }).strict();

/** For a payment that Wompi shows and Novi does not. Wompi's answer decides, not the number typed. */
export async function checkWompiTransaction(input: unknown): Promise<PaymentResult<{ message: string }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return fail("UNAUTHORIZED", gate.error);
  const parsed = CheckSchema.safeParse(input);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Copia el número de transacción tal como aparece en Wompi");
  const config = wompiConfig();
  if (!config) return fail("CONFIGURATION_ERROR", "El cobro con Wompi está apagado");
  try {
    const result = await syncWompiTransaction(createServiceRoleClient(), config, parsed.data.transactionId, { projectId: parsed.data.projectId });
    if (!result.ok) return result.reason === "retry" ? fail("DB_ERROR", "Wompi no respondió. Inténtalo en unos minutos.")
      : fail("NOT_FOUND", result.reason === "other_project" ? "Esa transacción no es de este pedido." : "Wompi no encuentra esa transacción.");
    revalidatePath("/admin/projects");
    revalidatePath(`/admin/projects/${parsed.data.projectId}`);
    const messages = { recorded: "Pago registrado.", voided: "El pago aparece anulado y dejó de contar.", review: "El valor no coincide con el pedido. Revísalo en Wompi.",
      updated: "Estado actualizado.", unchanged: "Novi ya tenía ese estado.", unknown: "Esa transacción no es de este pedido." } as const;
    return { success: true, data: { message: messages[result.outcome] } };
  } catch {
    return fail("CONFIGURATION_ERROR", "No pudimos consultar el pago. Reintenta.");
  }
}

const RefundSchema = z.object({ projectId: z.uuid(), paymentId: z.uuid(), expectedRevision: z.number().int().nonnegative(),
  reason: z.string().trim().min(10).max(500) }).strict();

/** Only the record. The money is returned from Wompi's own panel. */
export async function markGatewayPaymentRefunded(input: unknown): Promise<PaymentResult<null>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return fail("UNAUTHORIZED", gate.error);
  const parsed = RefundSchema.safeParse(input);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Escribe un motivo de al menos 10 caracteres");
  try {
    const { projectId, paymentId, expectedRevision, reason } = parsed.data;
    const { error } = await createServiceRoleClient().rpc("mark_gateway_payment_refunded", {
      p_project_id: projectId, p_payment_id: paymentId, p_expected_revision: expectedRevision, p_reason: reason, p_actor_user_id: gate.data.user_id,
    });
    if (error?.message.includes("Payment changed")) return fail("CONFLICT", "Este pago cambió. Recarga la página.");
    if (error) return fail("DB_ERROR", "No pudimos marcar la devolución. Reintenta.");
    revalidatePath("/admin/projects");
    revalidatePath(`/admin/projects/${projectId}`);
    return { success: true, data: null };
  } catch {
    return fail("CONFIGURATION_ERROR", "No pudimos marcar la devolución. Reintenta.");
  }
}
