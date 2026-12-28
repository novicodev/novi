import type { SceneContext } from "@/invitations/kit/scenes/stage";
import { BODY, clamp, mist, TITLE, widthOf, type Ink } from "./material";

/** Sizes are drawn for a phone of 390 x 700 px, or a computer of 1280 x 800, and scaled with `u`. */
export function pageOf({ W, H }: { W: number; H: number }) {
  const tall = W < H;
  return { tall, u: tall ? Math.min(W / 390, H / 700, 1.6) : Math.min(H / 800, W / 1280), cx: W / 2, cy: H / 2 };
}
export type Row = { key: string; size: number; family?: string; color: string; leading?: number; before?: number; height?: number; min?: number; button?: { w: number; h: number; background: string } };
type Placed = { element: HTMLElement; x: number; y: number; top: number };

/** The texts of a section. They come closer with the paper they are on, always around the center of the screen. */
export function textsOf(context: SceneContext) {
  const { W, H, text, style, fit } = context, all: Placed[] = [], held: Placed[] = [];
  return {
    /** A button over something the scene draws. It moves with the paper, like the texts. */
    hold(element: HTMLElement | undefined, x: number, y: number, w: number, h: number) {
      if (!element) return;
      style(element, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, transformOrigin: `${W / 2 - x}px ${H / 2 - y}px` });
      held.push({ element, x, y, top: 0 });
    },
    /** Puts texts one under another, each with its largest letter that fits. What was not answered leaves no gap. */
    stack(width: number, rows: Row[]) {
      const placed: Placed[] = [];
      let height = 0;
      for (const { key, size, family = TITLE, color, leading = 1.35, before = 0, height: room = Infinity, min = 14.5, button } of rows) {
        const element = text(key);
        if (!element) continue;
        height += placed.length ? before : 0;
        style(element, { position: "absolute", margin: "0", maxWidth: "none", width: `${button?.w ?? width}px`, color, fontFamily: `${family}, serif`, fontWeight: family === TITLE ? "900" : "500", lineHeight: String(leading), textAlign: "center", overflowWrap: "normal", willChange: "transform" });
        if (button) style(element, { height: `${button.h}px`, minHeight: "0", padding: "0", background: button.background, fontSize: `${size}px` });
        else if (!fit(element, { width, height: room, max: size, min: Math.min(size, min) })) style(element, { overflowWrap: "anywhere" });
        placed.push({ element, x: 0, y: 0, top: height });
        height += element.offsetHeight;
      }
      all.push(...placed);
      return {
        height,
        /** `x` is the center of the column. */
        place(x: number, y: number) {
          for (const item of placed) { item.x = x - parseFloat(item.element.style.width) / 2; item.y = y + item.top; style(item.element, { left: `${item.x}px`, top: `${item.y}px`, transformOrigin: `${W / 2 - item.x}px ${H / 2 - item.y}px` }); }
          return y + height;
        },
      };
    },
    /** Air under the texts, not under the buttons. */
    mist(c: Ink, color: string) {
      for (const { element, x, y } of all) if (!element.matches("a, input, [data-t='novi']")) { const width = element.offsetWidth, height = element.offsetHeight; mist(c, x + width / 2, y + height / 2, Math.min(width, widthOf(element.textContent ?? "", parseFloat(element.style.fontSize), element.style.fontWeight === "900" ? TITLE : BODY) + 16), height, color); }
    },
    /** `scale` is how close the paper is; beyond the stop the texts fade before they are too large to read. */
    move(scale: number, drift: number, opacity: number) {
      for (const { element } of [...all, ...held]) { element.style.opacity = String(opacity); element.style.visibility = opacity ? "visible" : "hidden"; element.style.transform = `translate(${drift.toFixed(1)}px, 0px) scale(${scale.toFixed(4)})`; }
    },
  };
}
export type Texts = ReturnType<typeof textsOf>;
export const bodyRow = (key: string, size: number, color: string, more: Partial<Row> = {}): Row => ({ key, size: Math.max(14.5, size), family: BODY, color, leading: 1.38, ...more });
export const buttonRow = (tall: boolean, u: number, background: string, key = "link"): Row => ({ key, size: Math.max(15, 18 * u), family: BODY, color: "#ffffff", before: 14 * u, button: { w: (tall ? 186 : 210) * u, h: Math.max(46, clamp(54 * u, 46, 64)), background } });
