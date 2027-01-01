import type { SceneContext } from "@/invitations/kit/scenes/stage";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** The part of `u` between `a` and `b`, softened at both ends. */
export const part = (u: number, a: number, b: number) => { const t = clamp((u - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;
export type Ink = CanvasRenderingContext2D;
export type View = { W: number; H: number; full: number };
export const isWide = ({ W, H }: View) => W > 700 && W > H * 1.05;

/** Images of the design, asked for once. */
export const HERE = "/invitation-releases/azahar/v1/";
const images = new Map<string, Promise<HTMLImageElement | null>>(), arrived = new Map<string, HTMLImageElement>();
/** Whoever draws with them asks here to be told when one arrives. */
export const waiting = new Set<() => void>();
export function load(name: string) {
  let coming = images.get(name);
  if (!coming) images.set(name, (coming = (async () => {
    const image = new Image(); image.src = `${HERE}${name}.webp`; await image.decode().catch(() => {});
    if (!image.naturalWidth) return null;
    arrived.set(name, image); waiting.forEach((run) => run()); return image;
  })()));
  return coming;
}
export function picture(name: string) { void load(name); return arrived.get(name) ?? null; }

/* Texts: they are the ones of the page. They are measured here so that the art knows where they are. */
let ruler: CanvasRenderingContext2D | null = null;
export function wrap(text: string, font: string, width: number) {
  ruler ??= document.createElement("canvas").getContext("2d")!;
  ruler.font = font;
  const lines: string[] = [];
  let widest = 0;
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.trim().split(/[ \t]+/)) { const next = line ? `${line} ${word}` : word; if (line && ruler.measureText(next).width > width) { lines.push(line); line = word; } else line = next; }
    lines.push(line);
  }
  for (const line of lines) widest = Math.max(widest, ruler.measureText(line).width);
  return { lines: lines.length, widest };
}
export const measure = (text: string, font: string) => wrap(text, font, 1e6).widest;
export type Look = { size: number; min?: number; family: string; weight?: number; italic?: boolean; leading: number; color: string; align?: "left" | "center" | "right" };
/** Puts a text in a box, lowering the letter until it fits. Returns its height. */
export function put(style: SceneContext["style"], element: HTMLElement | null, box: { x: number; y: number; w: number; h: number }, look: Look) {
  if (!element) return 0;
  const { min = 15, family, weight = 400, italic, leading, color, align = "left" } = look, text = element.textContent ?? "", slant = italic ? "italic " : "";
  let size = look.size, height = 0;
  for (;;) {
    const { lines, widest } = wrap(text, `${slant}${weight} ${size}px ${family}`, box.w);
    height = lines * size * leading;
    if ((height <= box.h && widest <= box.w) || size <= min) break;
    size = Math.max(min, size * 0.96);
  }
  style(element, { position: "absolute", left: `${box.x}px`, top: `${box.y}px`, width: `${Math.ceil(box.w) + 1}px`, maxWidth: "none", margin: "0", font: `${slant}${weight} ${size.toFixed(1)}px/${leading} ${family}`, color, textAlign: align, zIndex: "2" });
  return height;
}
export const seen = (style: SceneContext["style"], element: Element | null, light: number) => style(element, { opacity: light.toFixed(3), visibility: light < 0.01 ? "hidden" : "visible" });
