import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");

/** SHA-256 of reference, cents, currency, expiration and secret, in Wompi's order. */
export function integritySignature(input: { reference: string; amountInCents: number; currency: "COP"; expirationTime?: string }, secret: string): string {
  return sha256(`${input.reference}${input.amountInCents}${input.currency}${input.expirationTime ?? ""}${secret}`);
}

export const WompiEventSchema = z.object({
  event: z.string().max(100),
  data: z.record(z.string(), z.unknown()),
  signature: z.object({ properties: z.array(z.string().max(100)).min(1).max(20), checksum: z.string().max(200) }),
  timestamp: z.number().int().nonnegative(),
});
export type WompiEvent = z.infer<typeof WompiEventSchema>;

function valueAt(data: Record<string, unknown>, path: string): string | null {
  let value: unknown = data;
  for (const key of path.split(".")) {
    if (value === null || typeof value !== "object" || !Object.hasOwn(value, key)) return null;
    value = (value as Record<string, unknown>)[key];
  }
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? String(value) : null;
}

/** The list of signed fields comes with each event, so it is read and not assumed. */
export function verifyEventSignature(event: WompiEvent, secret: string): boolean {
  const values = event.signature.properties.map((path) => valueAt(event.data, path));
  if (values.some((value) => value === null) || !event.signature.properties.includes("transaction.id")) return false;
  const expected = Buffer.from(sha256(`${values.join("")}${event.timestamp}${secret}`));
  const supplied = Buffer.from(event.signature.checksum.toLowerCase());
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}
