import { inviteSegments } from "../utils/invite";

type InviteBlockProps = {
  familia?: string | null;
  nombres?: readonly (string | null)[] | null;
  cta?: string | null;
  /** Design injection point — the template supplies its own classes (zero editorial tokens here). */
  variant?: string;
  className?: string;
};

/**
 * Shared invite hierarchy (spec: shared-primitives — "InviteBlock").
 * Behavior-only shell: composes the familia → nombres → CTA hierarchy in
 * that order, skipping levels the event did not set (null/empty segments are
 * dropped by the pure inviteSegments helper). Design injected by the template
 * via className/variant.
 */
export function InviteBlock({
  familia,
  nombres,
  cta,
  variant,
  className,
}: InviteBlockProps) {
  const segments = inviteSegments(familia, nombres, cta);
  if (!segments.familia && segments.nombres.length === 0 && !segments.cta) {
    return null;
  }
  return (
    <div className={className} data-variant={variant}>
      {segments.familia ? <p data-level="familia">{segments.familia}</p> : null}
      {segments.nombres.length > 0 ? (
        <ul data-level="nombres">
          {segments.nombres.map((n, idx) => (
            <li key={idx}>{n}</li>
          ))}
        </ul>
      ) : null}
      {segments.cta ? <p data-level="cta">{segments.cta}</p> : null}
    </div>
  );
}