import { parseDetailPairs } from "../utils/details";

type DetailsCardsProps = {
  /** "detalle; valor" pairs — parsed by the pure parseDetailPairs helper. */
  items: readonly string[];
  /** Design injection point — the template supplies its own classes (zero editorial tokens here). */
  variant?: string;
  className?: string;
};

/**
 * Shared details cards (spec: shared-primitives — "DetailsCards").
 * Behavior-only shell: splits each "detalle; valor" item and renders one card
 * per pair with a symbol, detail and value separated; design injected by the
 * template via className/variant.
 */
export function DetailsCards({ items, variant, className }: DetailsCardsProps) {
  const pairs = parseDetailPairs(items);
  if (pairs.length === 0) return null;
  return (
    <ul className={className} data-variant={variant}>
      {pairs.map(({ detail, value }, idx) => (
        <li key={idx}>
          <span aria-hidden="true">◆</span>
          <span data-part="detail">{detail}</span>
          {value ? <span data-part="value">{value}</span> : null}
        </li>
      ))}
    </ul>
  );
}