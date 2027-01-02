import { whatsAppDigits } from "@/lib/commercial/requestHandoff";

/**
 * Who sells, as the law asks Novi to show it. These details are personal (a
 * natural person's NIT carries their cédula number) and this repository is
 * public, so they live only in the deployment's environment. Never write a real
 * value in code, tests, docs or a pull request.
 */
export interface LegalSeller {
  name: string;
  nit: string;
  address: string;
  city: string;
  vat: boolean;
  /** YYYY-MM-DD, chosen by the owner when publishing. */
  effectiveDate: string;
  phone: { label: string; url: string };
  email: string;
}

export const LEGAL_EMAIL = "privacidad@invitanovi.com";
/** Raise it when the meaning of the terms changes: every acceptance records it. */
const TERMS_REVISION = 1;
export const termsVersion = (seller: LegalSeller) => `${TERMS_REVISION}:${seller.effectiveDate}`;

export type LegalProblem = { variable: string; reason: string };
type Env = Record<string, string | undefined>;

const PLACEHOLDER = /[[\]<>{}]|x{3,}|\.{3}|…|pendiente|por (confirmar|definir)|ejemplo|placeholder|\btu (nombre|nit|direcci|ciudad)/i;
const text = (env: Env, key: string) => env[key]?.trim().replace(/\s+/g, " ") ?? "";

function checkDigit(body: string): number {
  const weights = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];
  const rest = [...body].reverse().reduce((sum, digit, index) => sum + Number(digit) * weights[index], 0) % 11;
  return rest < 2 ? rest : 11 - rest;
}

/** Formats a NIT, or null when its verification digit does not match. */
export function formatNit(value: string): string | null {
  const match = /^(\d{6,10})-(\d)$/.exec(value.replace(/[.\s]/g, ""));
  if (!match || /^(\d)\1+$/.test(match[1]) || checkDigit(match[1]) !== Number(match[2])) return null;
  return `${match[1].replace(/\B(?=(\d{3})+$)/g, ".")}-${match[2]}`;
}

function validDate(value: string): boolean {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/**
 * All or nothing. While a detail is missing or looks invented, `seller` is null
 * and the site publishes none of the legal texts, and takes no online payment.
 * `problems` names variables and never repeats their values.
 */
export function readLegalSeller(env: Env = process.env): { seller: LegalSeller | null; problems: LegalProblem[] } {
  const problems: LegalProblem[] = [];
  const need = (variable: string, minimum: number) => {
    const value = text(env, variable);
    if (!value) problems.push({ variable, reason: "falta" });
    else if (value.length < minimum || PLACEHOLDER.test(value)) problems.push({ variable, reason: "parece incompleto o de relleno" });
    return value;
  };
  const name = need("NOVI_LEGAL_NAME", 6);
  const rawNit = need("NOVI_LEGAL_NIT", 1);
  const nit = formatNit(rawNit);
  if (!nit && rawNit && !problems.some((problem) => problem.variable === "NOVI_LEGAL_NIT")) problems.push({ variable: "NOVI_LEGAL_NIT", reason: "el dígito de verificación no coincide" });
  const address = need("NOVI_LEGAL_ADDRESS", 8);
  const city = need("NOVI_LEGAL_CITY", 3);
  const vat = need("NOVI_LEGAL_IVA", 1).toLocaleLowerCase("es-CO").replace("í", "i");
  if (vat && vat !== "si" && vat !== "no") problems.push({ variable: "NOVI_LEGAL_IVA", reason: "debe ser si o no" });
  const effectiveDate = need("NOVI_LEGAL_EFFECTIVE_DATE", 1);
  if (effectiveDate && !validDate(effectiveDate)) problems.push({ variable: "NOVI_LEGAL_EFFECTIVE_DATE", reason: "debe ser una fecha como 2027-01-31" });
  const digits = whatsAppDigits(env.NEXT_PUBLIC_WHATSAPP_NUMBER);
  if (!digits) problems.push({ variable: "NEXT_PUBLIC_WHATSAPP_NUMBER", reason: "falta" });
  if (problems.length || !nit || !digits) return { seller: null, problems };
  return { problems, seller: { name, nit, address, city, vat: vat === "si", effectiveDate, email: LEGAL_EMAIL,
    phone: { label: digits.replace(/^57(\d{3})(\d{3})(\d{4})$/, "+57 $1 $2 $3"), url: `https://wa.me/${digits}` } } };
}

export const legalSeller = (env?: Env) => readLegalSeller(env).seller;
