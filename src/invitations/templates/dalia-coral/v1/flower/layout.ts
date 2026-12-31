import type { SceneContext } from "@/invitations/kit/scenes/stage";
import { BODY, clamp, TITLE } from "./material";

/** Sizes are drawn for a phone of 390 x 700 px, or a computer of 1280 x 800, and scaled with `u`. */
export function pageOf({ W, H }: { W: number; H: number }) {
  const tall = W < H;
  return { tall, u: tall ? Math.min(W / 390, H / 700, 1.6) : Math.min(H / 800, W / 1280), cx: W / 2, cy: H / 2, left: W * (tall ? 0.075 : 0.065) };
}
export type Page = ReturnType<typeof pageOf> & { W: number; H: number; full: number };
export type Row = { key: string; size: number; family?: string; color: string; leading?: number; before?: number; height?: number; min?: number; button?: { w: number; h: number; background: string } };

/** The texts of a section, which go up with it. */
export function textsOf(context: SceneContext) {
  const { text, style, fit } = context, all: HTMLElement[] = [];
  return {
    /** Puts texts one under another, each with its largest letter that fits. What was not answered leaves no gap. */
    stack(width: number, rows: Row[], align: "left" | "center" = "left") {
      const placed: Array<{ element: HTMLElement; top: number; bottom: number }> = [];
      let height = 0;
      for (const { key, size, family = TITLE, color, leading = 1.35, before = 0, height: room = Infinity, min = 14.5, button } of rows) {
        const element = text(key);
        if (!element) continue;
        height += placed.length ? before : 0;
        style(element, { position: "absolute", margin: "0", maxWidth: "none", width: `${button?.w ?? width}px`, color, fontFamily: `${family}, ${family === TITLE ? "serif" : "sans-serif"}`, fontWeight: family === TITLE ? "500" : "400", fontStyle: family === TITLE ? "italic" : "normal", lineHeight: String(leading), textAlign: button ? "center" : align, overflowWrap: "normal", willChange: "transform" });
        if (button) style(element, { height: `${button.h}px`, minHeight: "0", padding: "0", background: button.background, fontSize: `${size}px` });
        else if (!fit(element, { width, height: room, max: size, min: Math.min(size, min) })) style(element, { overflowWrap: "anywhere" });
        const top = height; height += element.offsetHeight + (family === TITLE && !button ? parseFloat(element.style.fontSize) * 0.14 : 0); placed.push({ element, top, bottom: height });
      }
      all.push(...placed.map(({ element }) => element));
      return {
        height,
        bottomOf: (key: string) => placed.find(({ element }) => element.dataset.t === key)?.bottom ?? 0,
        /** `x` is the left of the column, or its center when the texts are centered. */
        place(x: number, y: number) {
          for (const { element, top } of placed) style(element, { left: `${align === "center" ? x - parseFloat(element.style.width) / 2 : x}px`, top: `${y + top}px` });
          return y + height;
        },
      };
    },
    move(y: number, opacity: number) {
      for (const element of all) { element.style.opacity = opacity.toFixed(3); element.style.visibility = opacity ? "visible" : "hidden"; element.style.transform = y ? `translate(0px, ${y.toFixed(1)}px)` : "none"; }
    },
  };
}
export type Texts = ReturnType<typeof textsOf>;
export const bodyRow = (key: string, size: number, color: string, more: Partial<Row> = {}): Row => ({ key, size: Math.max(14.5, size), family: BODY, color, leading: 1.38, ...more });
export const buttonRow = (tall: boolean, u: number, background: string, key = "link"): Row => ({ key, size: Math.max(15, 18.5 * u), family: BODY, color: "#ffffff", before: 22 * u, button: { w: (tall ? 200 : 220) * u, h: Math.max(46, clamp(54 * u, 46, 64)), background } });
