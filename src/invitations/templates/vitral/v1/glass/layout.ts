import { sceneOrder, type Facts, type SceneId } from "@/invitations/kit/scenes/facts";
import type { SceneContext, SceneView } from "@/invitations/kit/scenes/stage";
import { order } from "../copy";
import { BODY, C, clamp, TITLE, widthOf, type Ink } from "./material";
import { wall } from "./window";

/** Sizes are drawn for a phone of 390 px, or for a computer of 1280 x 800, and scaled with `u`. */
export const screenOf = ({ W, H }: { W: number; H: number }) => {
  const tall = W < H;
  return { tall, u: tall ? Math.min(W / 390, 1.6) : Math.min(H / 800, W / 1280) };
};

/** The day comes and goes: some windows are seen from the dark side, others from the sunny wall. */
const PALE: Partial<Record<SceneId, boolean>> = { cover: false, message: true, countdown: false, date: true, ceremony: false, colors: true, gifts: false, note: true, rsvp: false };
export function groundOf(id: SceneId, facts: Facts) {
  let pale = false;
  for (const scene of sceneOrder(facts, order)) { pale = PALE[scene] ?? !pale; if (scene === id) break; }
  return pale
    ? { pale, wall: C.plaster, title: C.ink, soft: "#6a3f52", strong: "#a3225a", button: "#4a1f43", onButton: C.cream }
    : { pale, wall: C.night, title: C.cream, soft: "#dcc6d3", strong: "#ffc266", button: "#ffc98a", onButton: "#2a1224" };
}
export type Ground = ReturnType<typeof groundOf>;

const whenFree = (task: () => void) => (window.requestIdleCallback ? window.requestIdleCallback(task, { timeout: 300 }) : window.setTimeout(task, 60));

/**
 * Two canvases: the wall with its frames, which never changes, and the glass,
 * drawn again as the light moves. Painting a window takes a moment, so it is
 * done while the browser is free, or at once if the section is being watched.
 */
export function paint(context: SceneContext, ground: Ground, { still, live }: { still?: (c: Ink) => void; live: (c: Ink, p: number) => void }): Required<Pick<SceneView, "advance">> & { redraw(): void } {
  const { W, full, stage, canvas, style } = context;
  style(stage, { background: ground.wall, color: ground.title });
  const moving = canvas(), fixed = canvas();
  let ready = false, last = 0;
  const redraw = () => {
    if (!moving.canvas.isConnected) return;
    if (!ready) { ready = true; wall(fixed, W, full, ground.wall); still?.(fixed); }
    moving.clearRect(0, 0, W, full); live(moving, last);
  };
  whenFree(() => { if (!ready) redraw(); });
  return { redraw, advance(p) { last = p; if (ready || p > 0.01) redraw(); } };
}

export type Row = { key: string; size: number; family?: string; color: string; leading?: number; before?: number; height?: number; min?: number; button?: { w: number; h: number; background: string }; align?: "left" | "center" };
/** Puts the page's texts one under another, each with its largest letter that fits. What was not answered leaves no gap. */
export function stack({ text, style, fit }: SceneContext, width: number, rows: Row[]) {
  const placed: Array<{ element: HTMLElement; top: number }> = [];
  let height = 0;
  for (const { key, size, family = TITLE, color, leading = 1.3, before = 0, height: room = Infinity, min = 14.5, button, align = "left" } of rows) {
    const element = text(key);
    if (!element) continue;
    height += before;
    style(element, { position: "absolute", margin: "0", maxWidth: "none", width: `${button?.w ?? width}px`, color, fontFamily: `${family}, sans-serif`, lineHeight: String(leading), textAlign: button ? "center" : align, overflowWrap: "normal" });
    if (button) style(element, { height: `${button.h}px`, minHeight: "0", padding: "0", background: button.background, fontSize: `${size}px` });
    else if (!fit(element, { width, height: room, max: size, min: Math.min(size, min) })) style(element, { overflowWrap: "anywhere" });
    placed.push({ element, top: height });
    height += element.offsetHeight;
  }
  return { height, place(x: number, y: number) { for (const { element, top } of placed) style(element, { left: `${x}px`, top: `${y + top}px` }); return y + height; } };
}
/** The map button, in the color of its side of the wall. */
export const linkRow = (ground: Ground, tall: boolean, u: number): Row => ({ key: "link", size: (tall ? 17 : 20) * u, family: BODY, color: ground.onButton, before: 18 * u, button: { w: (tall ? 178 : 216) * u, h: Math.max(48, (tall ? 52 : 60) * u), background: ground.button } });

/** A short name goes on one line; a long one on two or three, with the largest letter possible. */
export function splitName(name: string, { width, max, height, leading = 0.95 }: { width: number; max: number; height: number; leading?: number }) {
  const words = name.trim().split(/\s+/).reduce<string[]>((parts, word) => {
    if (parts.length && /(^| )(de|del|la|las|los|y)$/i.test(parts[parts.length - 1])) parts[parts.length - 1] += ` ${word}`; else parts.push(word);
    return parts;
  }, []);
  const split = (from: number, lines: number): string[][] => lines === 1 ? [[words.slice(from).join(" ")]]
    : Array.from({ length: words.length - lines - from + 1 }, (_, i) => from + i + 1).flatMap((to) => split(to, lines - 1).map((rest) => [words.slice(from, to).join(" "), ...rest]));
  const options = [1, 2, 3].filter((lines) => lines <= words.length).map((lines) => split(0, lines)
    .map((text) => ({ text, size: Math.min((100 * width) / Math.max(...text.map((line) => widthOf(line, 100))), max, height / (0.9 + leading * (lines - 1))) }))
    .reduce((best, option) => (option.size > best.size ? option : best)));
  const largest = Math.max(...options.map(({ size }) => size));
  return options.find(({ size }) => size >= largest * 0.86)!;
}
/** The part of the scroll between `from` and `to`, as 0 to 1. */
export const part = (p: number, from: number, to: number) => clamp((p - from) / (to - from));
/** The clock counts down and the window fills up: 1 piece at :59, one more each second, all 60 at :00. */
export const litPieces = (secondsLeft: number) => 60 - secondsLeft;
