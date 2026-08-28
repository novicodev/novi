/**
 * DetailsCards data (spec: shared-primitives — "DetailsCards parses
 * detalle; valor pairs"). Pure parser so the component stays a thin design
 * shell: each item splits on the FIRST separator, an item without one becomes
 * detail + empty value, and empty/whitespace items are dropped.
 */

export type DetailPair = { detail: string; value: string };

export function parseDetailPairs(items: readonly string[]): DetailPair[] {
  const pairs: DetailPair[] = [];
  for (const item of items) {
    if (typeof item !== "string" || item.trim() === "") continue;
    const trimmed = item.trim();
    const sep = trimmed.indexOf(";");
    if (sep === -1) {
      pairs.push({ detail: trimmed, value: "" });
    } else {
      pairs.push({
        detail: trimmed.slice(0, sep).trim(),
        value: trimmed.slice(sep + 1).trim(),
      });
    }
  }
  return pairs;
}