import { canDraw, rowsOf } from "@/invitations/kit/gallery/placed";
import { printFerns, printPhoto } from "./cyanotype";
import { stackText, type TextMap } from "./fitText";
import { dashes, piece, placeCentered, rounded } from "./pieces";
import { ease, frame, lightGround, redThread, SANS, SERIF, type SceneBuilder, type StitchGroup } from "./scene";
import { C, contextOf, daisy, flower, lerp, rose, type Point, type Stitch } from "./thread";

const EDGES = ["#fbfcfd", "#fcc3d0", "#ffe7b0", "#dbe8f3"], SEAMS = [C.red, C.wine, C.blue, C.red];

/** A quilt: every photo is printed in blue on its own piece of cloth, which comes to its place and is sewn there. */
export const gallery: SceneBuilder = (W, h, o) => {
  const { v, u, tx, ty, width } = frame(W, h), { facts, copy, enter, full, images = [], scale } = o, T: TextMap = {}, G: StitchGroup[] = [], n = facts.gallery.length, exit = v ? 0.84 : 0.7;
  const end = stackText(T, tx, v ? h * 0.05 : ty, v ? width : W * 0.28, [
    { k: "title", t: copy.title, s: (v ? 34 : 58) * u, f: SERIF, c: C.deepBlue, leading: 1.12, height: (v ? 80 : 260) * u }, { k: "text", t: copy.text, s: (v ? 17.5 : 22) * u, f: SANS, c: C.blue, leading: 1.32, before: 4 * u },
  ]);
  const top = v ? end + 16 * u : h * 0.07, bottom = v ? h * 0.955 : h * 0.93, [x0, x1] = v ? [W * 0.055, W * 0.945] : [W * 0.42, W * 0.95], rows = rowsOf(n, v), gap = 10 * u, deep = Math.min((bottom - top) / rows.length, (x1 - x0) * 1.25), start = top + (bottom - top - deep * rows.length) / 2;
  const patches = rows.flatMap((count, row) => {
    const cell = (x1 - x0) / count, ph = deep - gap, pw = Math.min(cell - gap, ph * (count === 1 ? 1.15 : 0.95)), before = rows.slice(0, row).reduce((sum, value) => sum + value, 0);
    return Array.from({ length: count }, (_, i) => {
      const index = before + i, from = 0.06 + (0.62 * index) / n;
      return { x: (x0 + x1) / 2 + (i - (count - 1) / 2) * Math.min(cell, pw + gap * 2.2), y: start + deep * (row + 0.5), w: pw, h: ph, angle: (((index * 41) % 7) - 3) * 0.009, from, side: index % 2 ? 1 : -1 };
    });
  });
  const hem = 8 * u, turned = ({ x, y, w, h: ph, angle }: (typeof patches)[number], a: number, b: number): Point => { const dx = a - w / 2, dy = b - ph / 2; return [x + dx * Math.cos(angle) - dy * Math.sin(angle), y + dx * Math.sin(angle) + dy * Math.cos(angle)]; };
  patches.forEach((patch, i) => {
    const { w, h: ph, from } = patch, d = hem * 0.5, at = (a: number, b: number) => turned(patch, a, b);
    G.push({ a: from + 0.1, b: from + 0.25, needle: true, p: dashes([at(d, d), at(w - d, d), at(w - d, ph - d), at(d, ph - d), at(d, d)], SEAMS[i % 4], 2.3 * u) });
    // One corner has a flower, never over a face.
    const [fx, fy] = at(i % 2 ? w - 3 * u : 3 * u, ph - 4 * u), R = Math.min(15 * u, w * 0.13), bloom: Stitch[] = i % 3 === 0 ? flower(fx, fy, R * 1.25, { s: i + 2, w: 1.4 * u }) : i % 3 === 1 ? daisy(fx, fy, R, { color: "#ffe7b0", cc: C.honey }) : rose(fx, fy, R, { c0: C.red, c1: C.blush, w: 2.2 * u });
    G.push({ a: from + 0.2, b: Math.min(1, from + 0.32), p: bloom });
  });
  const side = enter < 0.5 ? (a: number) => W * a : (a: number) => W * (1 - a);
  G.push({ a: 0, b: 1, p: redThread(v ? [[W * enter, 0], [side(0.02), h * 0.05], [side(0.016), h * 0.5], [side(0.02), h * 0.95], [W * exit, full]] : [[W * enter, 0], [W * 0.38, h * 0.1], [W * 0.385, h * 0.6], [W * 0.42, h * 0.96], [W * exit, full]]) });

  /** Printed the first time it is seen, and again when its photo arrives. */
  const printed: Array<{ cloth: HTMLCanvasElement; photo: boolean }> = [];
  const print = (i: number) => {
    const image = images[i], onItsWay = image?.complete === false, photo = canDraw(image);
    if (printed[i] && (printed[i].photo === photo || !photo)) return printed[i].cloth;
    const { w, h: ph } = patches[i], cloth = piece(w, ph, rounded(w, ph, 3 * u), EDGES[i % 4], []), c = contextOf(cloth), sharp = Math.min(2, scale);
    if (photo) printPhoto(c, image, hem, hem, w - 2 * hem, ph - 2 * hem, sharp, "face"); else if (!onItsWay) printFerns(c, hem, hem, w - 2 * hem, ph - 2 * hem, sharp);
    printed[i] = { cloth, photo };
    return cloth;
  };
  /** Prints the next photo that has arrived, so none is printed in the middle of a scroll. */
  const ahead = () => { const i = patches.findIndex((_, index) => canDraw(images[index]) && !printed[index]?.photo); if (i >= 0) print(i); return i >= 0; };
  return {
    ground: lightGround(o), G, T, exit, front: true, ahead,
    photos: patches.map(({ x, y, w, h: ph }) => [x - w / 2, y - ph / 2, w, ph]),
    moving: (c, _p, max) => patches.forEach(({ x, y, angle, from, side: hand }, i) => {
      const t = ease((max - from + 0.06) / 0.16);
      if (t <= 0) return;
      c.save(); c.globalAlpha = Math.min(1, t * 2.5); c.translate(lerp(x + hand * W * 0.5, x, t), lerp(y + 46 * u, y, t)); c.rotate(lerp(hand * 0.5, angle, t)); placeCentered(c, print(i)); c.restore();
    }),
  };
};
