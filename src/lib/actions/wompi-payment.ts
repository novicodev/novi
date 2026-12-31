"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { hashOnboardingToken } from "@/lib/onboarding/access";
import { paymentPath } from "@/lib/payments/paymentLink";
import { consumePaymentRateLimit, PaymentTokenSchema } from "@/lib/payments/publicPayment";
import { newPaymentReference, wompiCheckoutUrl } from "@/lib/payments/wompi/checkout";
import { wompiConfig } from "@/lib/payments/wompi/config";
import { createServiceRoleClient } from "@/lib/supabase/server";

export type StartPaymentState = { error: string | null };

const StartedSchema = z.object({ reference: z.string(), amount: z.coerce.number().int().positive() });
const RETRY = "No pudimos abrir el pago. Inténtalo de nuevo en un momento.";
const ERRORS: readonly [string, string][] = [
  ["Payment in progress", "Ya tienes un pago en curso. Espera a que se confirme antes de hacer otro."],
  ["Payment under review", "Estamos revisando tu pago. Te escribiremos; no pagues otra vez."],
  ["Nothing to pay", "Este pedido ya no tiene un valor pendiente. Recarga la página."],
  ["Too many payment attempts", "Hiciste muchos intentos seguidos. Espera una hora o escríbenos."],
  ["Payment link not found", "Este enlace cambió. Pídenos el enlace vigente."],
];

/** Receives only the private token. The amount comes back from the order. */
export async function startWompiPayment(token: string): Promise<StartPaymentState> {
  let checkout: string;
  try {
    const config = wompiConfig();
    if (!config || !PaymentTokenSchema.safeParse(token).success) return { error: "Este enlace no está disponible. Escríbenos para darte uno vigente." };
    const hash = hashOnboardingToken(token);
    if (!consumePaymentRateLimit(hash)) return { error: RETRY };
    const { data, error } = await createServiceRoleClient().rpc("start_payment_attempt", {
      p_token_hash: hash, p_provider: "wompi", p_environment: config.environment, p_reference: newPaymentReference(),
    });
    if (error) return { error: ERRORS.find(([code]) => error.message.includes(code))?.[1] ?? RETRY };
    const started = StartedSchema.parse(data);
    checkout = wompiCheckoutUrl(config, { ...started, returnPath: paymentPath(token) });
  } catch {
    return { error: RETRY };
  }
  redirect(checkout);
}
