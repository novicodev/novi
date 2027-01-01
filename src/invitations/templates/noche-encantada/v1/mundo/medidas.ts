export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** The part of `u` between `a` and `b`, softened at both ends. */
export const part = (u: number, a: number, b: number) => { const t = clamp((u - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A smooth value through keys `[u, value]`, without stopping at them. */
export function along(keys: ReadonlyArray<readonly [number, number]>, u: number) {
  if (u <= keys[0][0]) return keys[0][1];
  const last = keys.length - 1;
  if (u >= keys[last][0]) return keys[last][1];
  const i = keys.findIndex(([at]) => at > u) - 1, [a, A] = keys[i], [b, B] = keys[i + 1], h = b - a, t = (u - a) / h;
  const slope = (k: number) => (k <= 0 || k >= last ? 0 : (keys[k + 1][1] - keys[k - 1][1]) / (keys[k + 1][0] - keys[k - 1][0]));
  return (2 * t ** 3 - 3 * t ** 2 + 1) * A + (t ** 3 - 2 * t ** 2 + t) * h * slope(i) + (-2 * t ** 3 + 3 * t ** 2) * B + (t ** 3 - t ** 2) * h * slope(i + 1);
}

/* Texts: they are the ones of the page. They are measured here so that the art knows where they are. */
let ruler: CanvasRenderingContext2D | null = null;
export const TITLE = `"Spirax", Georgia, serif`, BODY = `"IM Fell Great Primer", Georgia, serif`;
/** A little air between the letters, as a share of their size. */
export const TRACK = 0.018;
export function wrap(text: string, font: string, width: number, track = TRACK) {
  ruler ??= document.createElement("canvas").getContext("2d")!;
  ruler.font = font;
  const air = track * Number(font.match(/([\d.]+)px/)![1]), long = (words: string) => ruler!.measureText(words).width + words.length * air;
  const lines: string[] = [];
  let widest = 0;
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.trim().split(/[ \t]+/)) { const next = line ? `${line} ${word}` : word; if (line && long(next) > width) { lines.push(line); line = word; } else line = next; }
    lines.push(line);
  }
  for (const line of lines) widest = Math.max(widest, long(line));
  return { lines: lines.length, widest };
}
export type Look = { size: number; min?: number; family: string; weight?: number; leading: number; color: string; align?: "left" | "center" | "right"; track?: number };
export type Setter = (element: Element | null, styles: Partial<CSSStyleDeclaration>) => void;
/** Puts a text in a box, lowering the letter until it fits. Returns its height. */
export function put(style: Setter, element: HTMLElement | null, box: { x: number; y: number; w: number; h: number }, look: Look) {
  if (!element) return 0;
  const { min = 15, family, weight = 400, leading, color, align = "left", track = TRACK } = look, text = element.textContent ?? "";
  let size = look.size, height = 0;
  for (;;) {
    const { lines, widest } = wrap(text, `${weight} ${size}px ${family}`, box.w, track);
    height = lines * size * leading;
    if ((height <= box.h && widest <= box.w) || size <= min) break;
    size = Math.max(min, size * 0.96);
  }
  style(element, { position: "absolute", left: `${box.x}px`, top: `${box.y}px`, width: `${Math.ceil(box.w) + 1}px`, maxWidth: "none", margin: "0", font: `${weight} ${size.toFixed(1)}px/${leading} ${family}`, color, letterSpacing: `${track}em`, textAlign: align, textWrap: "balance", zIndex: "2" });
  return height;
}
