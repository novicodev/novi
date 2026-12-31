import { along, circle, contextOf, createCanvas, curve, drawCloth, drawFolds, drawStitch, isLight, lerp, mix, TAU, type Context, type Point, type Stitch } from "./thread";

const SCALE = 2, MARGIN = 20;

/** Cloth cut and sewn on top: prepared once, afterwards it only moves. */
export function piece(w: number, h: number, outline: (c: Context) => void, base: string, edge: Stitch[], shadow = 1) {
  const canvas = createCanvas((w + 2 * MARGIN) * SCALE, (h + 2 * MARGIN) * SCALE), c = contextOf(canvas), light = isLight(base);
  c.scale(SCALE, SCALE); c.translate(MARGIN, MARGIN);
  c.save(); c.shadowColor = `rgba(20,10,30,${0.4 * shadow})`; c.shadowBlur = 14; c.shadowOffsetY = 7; c.fillStyle = base; c.beginPath(); outline(c); c.fill(); c.restore();
  c.save(); c.beginPath(); outline(c); c.clip(); drawCloth(c, w + 2 * MARGIN, h + 2 * MARGIN, base, { cell: 2.4 }); drawFolds(c, w, h, light ? 0.9 : 0.4, light); c.restore();
  edge.forEach((stitch) => drawStitch(c, stitch));
  return canvas;
}
export type Piece = ReturnType<typeof piece>;
/** Places a piece by the corner of its cloth, leaving its shadow outside. */
export const place = (c: Context, item: Piece, x: number, y: number) => c.drawImage(item, x - MARGIN, y - MARGIN, item.width / SCALE, item.height / SCALE);
export const placeCentered = (c: Context, item: Piece) => c.drawImage(item, -item.width / SCALE / 2, -item.height / SCALE / 2, item.width / SCALE, item.height / SCALE);

export const dashes = (points: Point[], color: string, w = 2.2) => along(points, { length: (7 * w) / 2.2, gap: (3.2 * w) / 2.2, w, color });
export const polygon = (points: Point[]) => (c: Context) => { points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
export const rounded = (w: number, h: number, r: number) => (c: Context) => c.roundRect(0, 0, w, h, r);
/** A half outline, drawn from its axis, becomes a whole one. */
export const mirror = (half: Point[], cx: number): Point[] => [...half.map(([a, b]): Point => [cx + a, b]), ...[...half].reverse().map(([a, b]): Point => [cx - a, b])];
export const scaled = (points: Point[], k: number) => points.map(([a, b]): Point => [a * k, b * k]);
/** The seam runs parallel to the edge, `d` inside it. */
function inset(points: Point[], d: number) {
  const n = points.length, out: Point[] = [];
  const area = points.reduce((sum, [a, b], i) => { const [e, f] = points[(i + 1) % n]; return sum + a * f - e * b; }, 0);
  points.forEach(([x, y], i) => {
    const a = points[(i - 2 + n) % n], b = points[(i + 2) % n], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length >= 0.5) out.push([x - ((b[1] - a[1]) / length) * d * Math.sign(area), y + ((b[0] - a[0]) / length) * d * Math.sign(area)]);
  });
  return [...out, out[0]];
}
const dense = (points: Point[]) => points.flatMap((a, i): Point[] => {
  const b = points[(i + 1) % points.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
  return Array.from({ length: n }, (_, j) => [lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]);
});
/** Cuts the figure, sews its edge and adds its ornaments. */
export function patch(points: Point[], base: string, seam: string, { w = 1.6, extra = [] as Stitch[], d = 3.2, shadow = 1 } = {}) {
  const outline = dense(points);
  return piece(Math.max(...outline.map((p) => p[0])), Math.max(...outline.map((p) => p[1])), polygon(outline), base, [...dashes(inset(outline, d), seam, w), ...extra], shadow);
}
export const button = (R: number, color: string, thread: string) => piece(2 * R, 2 * R, (c) => c.arc(R, R, R, 0, TAU), color, [
  ...dashes(circle(R, R, R * 0.78), mix(color, "#ffffff", 0.35), 1.4), [R * 0.72, R * 0.72, R * 1.28, R * 1.28, R * 0.13, thread], [R * 1.28, R * 0.72, R * 0.72, R * 1.28, R * 0.13, thread],
], 0.7);
/** Builds the pieces the first time the section is seen. */
export function lazy<T>(build: () => T) { let value: T | undefined; return () => (value ??= build()); }
export const bend = (...points: Point[]) => curve(points, 8);
