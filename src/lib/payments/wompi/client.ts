import "server-only";
import { z } from "zod";
import type { PaymentMethod } from "../types";
import type { WompiConfig } from "./config";

export const WompiTransactionIdSchema = z.string().trim().regex(/^[A-Za-z0-9-]{5,100}$/);

const TransactionSchema = z.object({
  data: z.object({
    id: WompiTransactionIdSchema,
    reference: z.string().min(1).max(255),
    status: z.enum(["PENDING", "APPROVED", "DECLINED", "VOIDED", "ERROR"]),
    amount_in_cents: z.number().int().positive(),
    currency: z.string().max(10),
    payment_method_type: z.string().max(60).nullish(),
    finalized_at: z.iso.datetime({ offset: true }).nullish().catch(null),
  }),
});
export type WompiTransaction = z.infer<typeof TransactionSchema>["data"];

export type TransactionLookup = { found: true; transaction: WompiTransaction } | { found: false; reason: "not_found" | "unavailable" };

const TIMEOUT_MS = 8_000;

/** Asks Wompi itself. Only this answer moves money in Novi, never a notice or the browser. */
export async function fetchWompiTransaction(config: WompiConfig, id: string, request: typeof fetch = fetch): Promise<TransactionLookup> {
  const parsed = WompiTransactionIdSchema.safeParse(id);
  if (!parsed.success) return { found: false, reason: "not_found" };
  try {
    const response = await request(`${config.apiUrl}/transactions/${encodeURIComponent(parsed.data)}`, {
      headers: { Authorization: `Bearer ${config.privateKey}` },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404) return { found: false, reason: "not_found" };
    if (!response.ok) return { found: false, reason: "unavailable" };
    const body = TransactionSchema.safeParse(await response.json());
    if (!body.success || body.data.data.id !== parsed.data) return { found: false, reason: "unavailable" };
    return { found: true, transaction: body.data.data };
  } catch {
    return { found: false, reason: "unavailable" };
  }
}

export function paymentMethodOf(type: string | null | undefined): PaymentMethod {
  const value = type?.toUpperCase() ?? "";
  if (value === "CARD") return "card";
  if (value === "PSE") return "pse";
  if (value === "NEQUI") return "nequi";
  if (value === "DAVIPLATA") return "daviplata";
  return value.startsWith("BANCOLOMBIA") ? "bancolombia" : "other";
}
