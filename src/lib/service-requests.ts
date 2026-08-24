import { createHmac } from "node:crypto";

export function getRequestHmacSecret(): string {
  const secret = process.env.SERVICE_REQUEST_HMAC_SECRET?.trim();
  if (!secret) throw new Error("SERVICE_REQUEST_HMAC_SECRET is required");
  return secret;
}

export function hashRequestValue(value: string): string {
  return createHmac("sha256", getRequestHmacSecret()).update(value).digest("hex");
}

export function createRequestReference(idempotencyKey: string): string {
  return `sol-${hashRequestValue(idempotencyKey).slice(0, 12)}`;
}
