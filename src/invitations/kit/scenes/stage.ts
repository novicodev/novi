import { computeTimeLeft, type TimeLeft } from "../countdown/useCountdown";
import type { Facts, SceneId } from "./facts";
import { lastReply, REPLY_EVENT, type Reply } from "./reply";

export { REPLY_EVENT, type Reply } from "./reply";

/** What the engine itself needs from the answers of any event. */
export type Timed = { start: string };
export type SceneContext<F extends Timed = Facts> = {
  facts: F;
  /** Holds the page's real texts. The scene places them and draws around them. */
  stage: HTMLElement;
  /** `H` is the height with the browser bar visible, where every text must fit; `full` is without it, where the art must reach. */
  W: number; H: number; full: number;
  photo: HTMLImageElement | null;
  /** The guest asked for less motion: `advance` is called once, with 1. */
  still: boolean;
  text(key: string): HTMLElement | null;
  /** «Hecha con novi», at the bottom of the last section when the invitation has it. Its scene leaves it `SIGNATURE_ROOM`, and can move it with `style`. */
  signature: HTMLElement | null;
  /** Adds art behind the texts, or in front of them. It is removed with the scene. */
  add<T extends Element>(node: T, front?: boolean): T;
  /** Says where a text drawn on the canvas is, so the music button does not cover it. */
  written(box: { x: number; y: number; w: number; h: number }): void;
  /** A canvas of the whole screen, already scaled to CSS pixels. */
  canvas(front?: boolean): CanvasRenderingContext2D;
  /** Changes an element of the page; its own style comes back when the scene goes. */
  style(element: Element | null, styles: Partial<CSSStyleDeclaration>): void;
  /** Lowers the letter until the text fits. Returns its size, or 0 when not even the smallest fits. */
  fit(element: Element | null, box: { width: number; height: number; max: number; min?: number }): number;
};
export type SceneView = {
  /** Shows the scene at `p`, from 0 to 1. It must give the same picture whatever `p` came before. */
  advance?(p: number): void;
  /** Once per second, only while it is on screen. */
  tick?(left: TimeLeft): void;
  /** The guest answered. With `settled` it must show how it ends, without playing it. */
  reply?(reply: Reply): void;
};
export type Scene<F extends Timed = Facts> = {
  /** Screens of scroll it holds. 1 does not hold. A gallery can hold more the more photos it has. */
  screens?: number | ((facts: F) => number);
  /** Milliseconds it plays by itself when the page opens, for the cover. */
  opening?: number;
  mount(context: SceneContext<F>): SceneView | void;
};
/** The scene of each section. A wedding has other sections than an XV. */
export type Scenes<F extends Timed = Facts, Id extends string = SceneId> = Partial<Record<Id, Scene<F>>>;

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

function fit(element: HTMLElement, { width, height, max, min = 15 }: { width: number; height: number; max: number; min?: number }) {
  element.style.maxWidth = `${width}px`;
  for (let size = max; ; size = Math.max(min, size * 0.95)) {
    element.style.fontSize = `${size.toFixed(1)}px`;
    if (element.scrollWidth <= Math.ceil(width) && element.offsetHeight <= height) return size;
    if (size <= min) return 0;
  }
}

/**
 * Turns the readable page into the staged invitation. It is an enhancement: if
 * it never runs, or the screen is too short, the page stays as the server sent
 * it. Only the scenes near the screen exist, so a long invitation does not fill
 * the memory of a simple phone. Returns how to undo it.
 */
export function mountScenes<F extends Timed = Facts, Id extends string = SceneId>(root: HTMLElement, scenes: Scenes<F, Id>, facts: F): () => void {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, stop = new AbortController(), listen = { signal: stop.signal, passive: true };
  const parts = [...root.querySelectorAll<HTMLElement>("[data-scene]")].map((section) => ({
    section, stage: section.firstElementChild as HTMLElement, scene: scenes[section.dataset.scene as Id],
    view: null as SceneView | null, undo: [] as Array<() => void>, styled: new Set<HTMLElement>(), target: 0, shown: -1,
  }));
  type Part = (typeof parts)[number];
  // `--action-space` is what a fixed button of the page around takes at the bottom, as in the public demos.
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;width:0;height:100vh;height:calc(100svh - var(--action-space, 0px));visibility:hidden;pointer-events:none";
  root.append(probe);
  let W = 0, H = 0, full = 0, frame = 0, last = 0, opened = 0, resizing = 0, reply: Reply | null = null;

  const style = (part: Part, element: HTMLElement, styles: Partial<CSSStyleDeclaration>) => {
    if (!part.styled.has(element)) {
      const before = element.getAttribute("style");
      part.styled.add(element);
      part.undo.push(() => { if (before === null) element.removeAttribute("style"); else element.setAttribute("style", before); });
    }
    Object.assign(element.style, styles);
  };
  const mount = (part: Part) => {
    if (part.view) return;
    const { stage, section } = part, signature = section.querySelector<HTMLElement>("[data-signature]");
    // A very long answer lowers the letter of its whole section before the scene places anything.
    for (let size = 1; size > 0.77; size -= 0.04) { style(part, stage, { fontSize: `${size}em` }); if (stage.scrollHeight <= stage.clientHeight) break; }
    const add = <T extends Element>(node: T, front = false) => {
      if (!node.hasAttribute("aria-hidden")) node.setAttribute("aria-hidden", "true");
      if (front) stage.append(node); else stage.prepend(node);
      part.undo.push(() => { if (node instanceof HTMLCanvasElement) node.width = node.height = 0; node.remove(); });
      return node;
    };
    part.view = part.scene?.mount({
      facts, stage, W, H, full, still, signature, add,
      photo: root.querySelector<HTMLImageElement>("img[data-photo]"),
      text: (key) => stage.querySelector<HTMLElement>(`[data-t="${key}"]`),
      style: (element, styles) => { if (element) style(part, element as HTMLElement, styles); },
      fit: (element, box) => { if (!element) return box.max; style(part, element as HTMLElement, {}); return fit(element as HTMLElement, box); },
      written: ({ x, y, w, h }) => { const mark = add(document.createElement("span")); mark.dataset.written = ""; mark.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;pointer-events:none`; },
      canvas: (front) => {
        const canvas = document.createElement("canvas"), scale = Math.min(2, devicePixelRatio || 1);
        canvas.width = Math.round(W * scale); canvas.height = Math.round(full * scale);
        canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
        const context = add(canvas, front).getContext("2d")!;
        context.scale(scale, scale);
        return context;
      },
    }) ?? {};
    part.view.advance?.(Math.max(0, part.shown));
    tick(part);
    if (reply) part.view.reply?.({ ...reply, settled: true });
  };
  const unmount = (part: Part) => { part.undo.reverse().forEach((restore) => restore()); part.undo = []; part.styled.clear(); part.view = null; };
  const tick = (part: Part) => {
    const left = computeTimeLeft(facts.start);
    if (!left) return;
    for (const unit of part.stage.querySelectorAll<HTMLElement>("[data-unit]")) unit.textContent = String(left[unit.dataset.unit as "days"]);
    part.view?.tick?.(left);
  };
  const onScreen = (part: Part) => { const { top, bottom } = part.section.getBoundingClientRect(); return top < full && bottom > 0; };

  const update = () => {
    // On a phone lying down there is no stage: a scroll must not mount scenes over the readable page.
    if (root.dataset.live === undefined) return;
    for (const part of parts) {
      const { top, bottom, height } = part.section.getBoundingClientRect(), travel = height > full * 1.3 ? height - full : -H * 0.04;
      if (top < full * 2 && bottom > -full) mount(part); else if (top > full * 3.5 || bottom < -full * 2.5) unmount(part);
      if (!still && !part.scene?.opening) part.target = clamp((H * 0.72 - top) / (H * 0.72 + travel));
    }
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(animate); }
  };
  const animate = (now: number) => {
    const ease = 1 - Math.exp(-clamp(now - last, 0, 64) / 140);
    let moving = false;
    last = now;
    for (const part of parts) {
      const opening = part.scene?.opening;
      if (opening && !still && part.shown < 1) {
        opened ||= now;
        const t = clamp((now - opened) / opening);
        part.target = part.shown = t * t * (3 - 2 * t);
        part.view?.advance?.(part.shown);
        moving = true;
        continue;
      }
      const left = part.target - part.shown;
      if (Math.abs(left) < 0.0004) continue;
      part.shown = Math.abs(left) < 0.002 || !part.view ? part.target : Math.max(0, part.shown) + (part.target - Math.max(0, part.shown)) * ease;
      part.view?.advance?.(part.shown);
      moving = true;
    }
    frame = moving ? requestAnimationFrame(animate) : 0;
  };
  const clear = () => { cancelAnimationFrame(frame); frame = 0; parts.forEach(unmount); };
  const build = () => {
    clear();
    W = root.clientWidth; H = probe.clientHeight;
    if (W < 300 || H < 480) { delete root.dataset.live; return; }
    root.dataset.live = "";
    for (const { section, scene } of parts) section.style.setProperty("--screens", String(still ? 1 : typeof scene?.screens === "function" ? scene.screens(facts) : scene?.screens ?? 1));
    full = Math.max(H, parts[0].stage.clientHeight);
    if (still) for (const part of parts) part.target = part.shown = 1;
    update();
  };

  const photo = root.querySelector<HTMLImageElement>("img[data-photo]");
  const ready = Promise.allSettled([document.fonts.ready, photo?.decode()]);
  Promise.race([ready, new Promise((resolve) => setTimeout(resolve, 4000))]).then(() => {
    if (stop.signal.aborted) return;
    reply = lastReply(root);
    build();
    addEventListener("scroll", update, listen);
    addEventListener("resize", () => {
      clearTimeout(resizing);
      // The browser bar and the keyboard change the height; only a real change builds again.
      resizing = window.setTimeout(() => { if (root.clientWidth !== W || (Math.abs(probe.clientHeight - H) > 120 && !root.querySelector("input:focus"))) build(); }, 250);
    }, listen);
    root.addEventListener(REPLY_EVENT, (event) => { reply = (event as CustomEvent<Reply>).detail; for (const part of parts) part.view?.reply?.(reply); }, listen);
  });
  const second = setInterval(() => { if (!document.hidden) for (const part of parts) if (onScreen(part)) tick(part); }, 1000);

  return () => {
    stop.abort(); clearInterval(second); clearTimeout(resizing); clear(); probe.remove();
    delete root.dataset.live;
    for (const { section } of parts) section.style.removeProperty("--screens");
  };
}
