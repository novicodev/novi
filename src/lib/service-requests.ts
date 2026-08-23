import { createHmac } from "node:crypto";

const HMAC_SECRET =
  process.env.SERVICE_REQUEST_HMAC_SECRET ??
  process.env.SUPABASE_SERVICE_ROLE_KEY ??
  "novi-development-only-request-secret";

export function hashRequestValue(value: string): string {
  return createHmac("sha256", HMAC_SECRET).update(value).digest("hex");
}

export function createRequestReference(idempotencyKey: string): string {
  return `sol-${hashRequestValue(idempotencyKey).slice(0, 12)}`;
}
