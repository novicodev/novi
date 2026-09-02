import { createHash, randomBytes } from "crypto";

export const ONBOARDING_TOKEN_BYTES = 32;

export function generateOnboardingToken(): string {
  return randomBytes(ONBOARDING_TOKEN_BYTES).toString("base64url");
}

export function hashOnboardingToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function onboardingPath(token: string): string {
  return `/start/${encodeURIComponent(token)}`;
}
