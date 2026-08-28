/**
 * InviteBlock data (spec: shared-primitives — "InviteBlock composes
 * familia → nombres → CTA"). Pure normalization so the component stays a
 * thin design shell: null/empty segments are dropped and every kept segment
 * is trimmed — the component renders only the hierarchy levels the event set.
 */

export type InviteSegments = {
  familia: string | null;
  nombres: string[];
  cta: string | null;
};

function nonEmpty(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed !== "" ? trimmed : null;
}

export function inviteSegments(
  familia: string | null | undefined,
  nombres: readonly (string | null)[] | null | undefined,
  cta: string | null | undefined
): InviteSegments {
  return {
    familia: nonEmpty(familia),
    nombres: (nombres ?? []).map(nonEmpty).filter((n): n is string => n !== null),
    cta: nonEmpty(cta),
  };
}