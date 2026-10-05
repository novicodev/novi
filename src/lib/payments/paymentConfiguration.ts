import { z } from "zod";
import { PAYMENT_MODES, type PaymentMode } from "@/lib/commercial/order";
import { MAX_COP_AMOUNT } from "./schemas";

const amountSchema = z.number().int().min(0).max(MAX_COP_AMOUNT);
const snapshotSchema = z.object({
  version: z.literal(1),
  payment: z.object({ mode: z.enum(PAYMENT_MODES), amount: amountSchema }),
});

export interface PaymentConfiguration {
  mode: PaymentMode | null;
  amount: number;
}

export const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  full: "Pago completo",
  half: "Anticipo del 50%",
  custom: "Anticipo personalizado",
};

export function readPaymentConfiguration(snapshot: unknown, deposit: unknown): PaymentConfiguration | null {
  const parsed = snapshotSchema.safeParse(snapshot);
  const threshold = amountSchema.safeParse(deposit);
  if (threshold.success) return { mode: parsed.success ? parsed.data.payment.mode : null, amount: threshold.data };
  return parsed.success ? parsed.data.payment : null;
}

export function suggestedDeposit(configuration: PaymentConfiguration | null, paidAmount: number): string {
  if (!configuration) return "";
  const remaining = Math.max(0, configuration.amount - paidAmount);
  return remaining > 0 ? String(remaining) : "";
}
