import type { z } from "zod";
import type { NoviSignatureSchema } from "./contract";

/** The invitation closes with «Hecha con novi». Without the mark, as in every one published before it existed, nothing is shown. */
export const noviSignature: z.infer<typeof NoviSignatureSchema> = { payload: { version: 1 }, fallback: "omit" };

/** What it takes at the bottom of its section: neither texts nor buttons go there. */
export const SIGNATURE_ROOM = 34;

type Signable = { capabilities: object };
export const isSigned = (document: unknown): boolean =>
  Boolean((document as { capabilities?: { noviSignature?: unknown } | null } | null | undefined)?.capabilities?.noviSignature);

/** The same document with or without the signature. */
export function withSignature<T extends Signable>(document: T, signed: boolean): T {
  const capabilities: Record<string, unknown> = { ...document.capabilities };
  if (signed) capabilities.noviSignature = noviSignature; else delete capabilities.noviSignature;
  return { ...document, capabilities };
}

/**
 * Whether a new draft is signed. The first one is; the next ones keep what the
 * saved draft has, so an invitation from before the signature does not get it
 * by being corrected, and one whose client asked to remove it stays without it.
 */
export const signsNextDraft = (savedDraft: unknown, requested?: boolean): boolean => requested ?? (savedDraft == null || isSigned(savedDraft));

/** Where it leads. It says which design it came from, never whose invitation it is. */
export const signatureHref = (design: string) => `/invitaciones?utm_source=invitacion&utm_medium=firma&utm_content=${design}`;
