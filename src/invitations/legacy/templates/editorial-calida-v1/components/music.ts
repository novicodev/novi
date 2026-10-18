/**
 * MusicPlayer presence gate (spec: shared-primitives — "MusicPlayer renders
 * only when musicUrl set"). Pure: a URL is present when it is a non-empty
 * string after trimming; the client component returns null otherwise (zero
 * DOM nodes — the section adds no visual node when unset).
 */
export function musicUrlPresent(url: string | null | undefined): boolean {
  return typeof url === "string" && url.trim() !== "";
}