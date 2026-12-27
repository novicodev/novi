import type { Facts, SceneCopy, SceneId } from "../facts";
import type { TextMap } from "./fitText";
import { along, C, clamp, curve, leaf, mix, random, stem, type Context, type Point, type Stitch } from "./thread";

export const SCRIPT = "$px \"Hilo Script\"", SERIF = "400 $px \"Hilo Serif\"", SANS = "500 $px \"Hilo Sans\"", BLOCK = "$px \"Hilo Block\"";
export const BLUSH = "#f8d9df";

/** Stitches sewn while the section travels from progress `a` to `b`. */
export type StitchGroup = { a: number; b: number; p: Stitch[]; needle?: boolean };
export type Clock = { days: number; hours: number; minutes: number; seconds: number };
export type SceneInput = {
  facts: Facts; copy: SceneCopy[SceneId]; days: number;
  /** Where the red thread comes in, and the ground of the previous section. */
  enter: number; previous: string | null;
  photo: HTMLImageElement | null; scale: number;
  /** The photos of the gallery, which can still be on their way. */
  images?: HTMLImageElement[];
  /** Height once the browser bar hides. What the guest reads stays inside `h`; the cloth goes on to here. */
  full: number;
};
export type Scene = {
  ground: string; G: StitchGroup[]; T: TextMap;
  /** Where the red thread leaves, as a share of the width: the next section picks it up there. */
  exit: number;
  /** Painted once, under the stitches. */
  before?: (c: Context) => void;
  /** Redrawn every second. */
  live?: (c: Context, clock: Clock, p: number) => void;
  /** Redrawn with the scroll. `max` is the furthest progress reached. */
  moving?: (c: Context, p: number, max: number) => void;
  /** Heavy work to do before the guest arrives, one part per call. Says whether it did something. */
  ahead?: () => boolean;
  /** The stitches go over the moving pieces. */
  front?: boolean;
  /** Where the buttons of the photos go: left, top, width and height. They stay over what `moving` draws. */
  photos?: Array<[number, number, number, number]>;
  /** Stitches that answer the guest. */
  reply?: { name: (name: string) => Stitch[]; party: Stitch[] };
};
export type SceneBuilder = (W: number, h: number, o: SceneInput) => Scene;

/** Shared measures: `v` is a portrait screen, `u` scales a 390 px or 1280 px drawing to it and `tall` goes from 0 on a short phone to 1 on a long one. */
export function frame(W: number, h: number) {
  const v = W < h, u = v ? W / 390 : Math.min(h / 800, W / 1280);
  return { v, u, tall: v ? clamp((h / W - 1.75) / 0.45) : 0, tx: v ? W * 0.085 : W * 0.07, ty: v ? h * 0.06 : h * 0.2, width: v ? W * 0.81 : W * 0.38 };
}
export const lightGround = (o: SceneInput) => (o.previous === C.cloth ? BLUSH : C.cloth);
export const redThread = (points: Point[], color: string = C.red) => along(curve(points), { length: 11, gap: 6, w: 2.8, color });
export const ease = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));

/** Stem and alternating leaves along a curve. `pale` is for dark grounds. */
export function vine(points: Point[], k: number, seed: number, pale = true) {
  const r = random(seed), path = curve(points, 18), last = path.length - 1, leaves: Stitch[] = [];
  let side = 1;
  for (let i = 5; i <= last; i += 6) {
    const before = path[Math.max(0, i - 1)], after = path[Math.min(last, i + 1)];
    side = -side;
    const angle = Math.atan2(after[1] - before[1], after[0] - before[0]) + side * (0.75 + r() * 0.4), size = (16 + r() * 13) * k;
    leaves.push(...leaf(path[i][0], path[i][1], angle, size, size * 0.27, { w: 1.55 * k, c0: pale ? "#5e9a74" : C.leaf, c1: pale ? "#bfe0a4" : C.lightLeaf }));
  }
  return { stem: stem(path, 2.3 * k, C.lightLeaf), leaves };
}
export const lighter = (color: string, t = 0.5) => mix(color, "#ffffff", t);
