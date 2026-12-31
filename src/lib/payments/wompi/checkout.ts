import { randomUUID } from "node:crypto";
import { WOMPI_CHECKOUT_URL, type WompiConfig } from "./config";
import { integritySignature } from "./signature";

/** Long enough to pay, short enough that an old tab cannot charge an old price. */
export const CHECKOUT_MINUTES = 60;

export const newPaymentReference = () => `novi-${randomUUID().replaceAll("-", "")}`;

/** `amount` always comes from the order, through start_payment_attempt. */
export function wompiCheckoutUrl(config: WompiConfig, input: { reference: string; amount: number; returnPath: string }, now = new Date()): string {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) throw new Error("Invalid payment amount");
  const amountInCents = input.amount * 100;
  const expirationTime = new Date(now.getTime() + CHECKOUT_MINUTES * 60_000).toISOString();
  const url = new URL(WOMPI_CHECKOUT_URL);
  url.search = new URLSearchParams({
    "public-key": config.publicKey,
    currency: "COP",
    "amount-in-cents": String(amountInCents),
    reference: input.reference,
    "signature:integrity": integritySignature({ reference: input.reference, amountInCents, currency: "COP", expirationTime }, config.integritySecret),
    "redirect-url": `${config.siteUrl}${input.returnPath}`,
    "expiration-time": expirationTime,
  }).toString();
  return url.href;
}
