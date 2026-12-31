import "server-only";

export type WompiEnvironment = "sandbox" | "production";

export interface WompiConfig {
  environment: WompiEnvironment;
  publicKey: string;
  privateKey: string;
  integritySecret: string;
  eventsSecret: string;
  apiUrl: string;
  siteUrl: string;
}

export const WOMPI_CHECKOUT_URL = "https://checkout.wompi.co/p/";
const API_URLS: Record<WompiEnvironment, string> = {
  sandbox: "https://sandbox.wompi.co/v1",
  production: "https://production.wompi.co/v1",
};

/** Only a server on this same machine can stand in for Wompi, and never in production. */
function loopback(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname) ? url.href.replace(/\/$/, "") : null;
  } catch {
    return null;
  }
}

/**
 * Null means that Wompi is off, and then nothing about it is read, shown or
 * called. Real keys work only in the production deployment and test keys only
 * outside it: a fictitious payment can never enter the real ledger, nor a real
 * charge a test one.
 */
export function wompiConfig(env: Record<string, string | undefined> = process.env): WompiConfig | null {
  if (env.WOMPI_ENABLED?.trim() !== "true") return null;
  const environment: WompiEnvironment = env.VERCEL_ENV === "production" ? "production" : "sandbox";
  const mode = environment === "production" ? "prod" : "test";
  const publicKey = env.WOMPI_PUBLIC_KEY?.trim() ?? "";
  const privateKey = env.WOMPI_PRIVATE_KEY?.trim() ?? "";
  const integritySecret = env.WOMPI_INTEGRITY_SECRET?.trim() ?? "";
  const eventsSecret = env.WOMPI_EVENTS_SECRET?.trim() ?? "";
  const siteUrl = (env.NEXT_PUBLIC_SITE_URL?.trim() ?? "").replace(/\/+$/, "");
  const valid = publicKey.startsWith(`pub_${mode}_`) && privateKey.startsWith(`prv_${mode}_`)
    && integritySecret.startsWith(`${mode}_integrity_`) && eventsSecret.startsWith(`${mode}_events_`)
    && (environment === "production" ? siteUrl.startsWith("https://") : /^https?:\/\//.test(siteUrl));
  if (!valid) {
    // Never the values, not even their beginning.
    console.warn("wompi disabled: keys or NEXT_PUBLIC_SITE_URL do not match this environment", { environment });
    return null;
  }
  const apiUrl = (environment === "sandbox" ? loopback(env.WOMPI_API_URL?.trim()) : null) ?? API_URLS[environment];
  return { environment, publicKey, privateKey, integritySecret, eventsSecret, apiUrl, siteUrl };
}
