import "server-only";
import { createHmac } from "node:crypto";
import { hashOnboardingToken, onboardingPath } from "@/lib/onboarding/access";
import { getRequestHmacSecret } from "@/lib/service-requests";

/**
 * The link's token is derived, not stored: the administrator can copy the same
 * link again, and the database only holds its hash.
 */
export function paymentLinkToken(projectId: string, version: number): string {
  return createHmac("sha256", getRequestHmacSecret()).update(`payment-link:v1:${projectId}:${version}`).digest("base64url");
}

export const paymentLinkHash = (projectId: string, version: number) => hashOnboardingToken(paymentLinkToken(projectId, version));

export const paymentPath = (token: string) => `${onboardingPath(token)}/pago`;
