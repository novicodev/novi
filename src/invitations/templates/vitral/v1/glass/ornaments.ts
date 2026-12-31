import { C, curve, disc, glass, lead, lerp, mix, random, TAU, trace, type Ink, type Point, type Shape } from "./material";

/** Flowers, leaves and stems, made of the same pieces of glass. */
export function petal(x: number, y: number, angle: number, length: number, width: number): Shape {
  const cos = Math.cos(angle), sin = Math.sin(angle), half: Shape = [[length * 0.22, width * 0.55], [length * 0.62, width], [length * 0.93, width * 0.55]];
  const outline: Shape = [[0, 0], ...half, [length, 0], ...[...half].reverse().map(([u, v]): Point => [u, -v])];
  return curve(outline.map(([u, v]) => [x + u * cos - v * sin, y + u * sin + v * cos]), 5, true);
}
export type FlowerOptions = { n?: number; inner?: string; outer?: string; center?: string; turn?: number; w?: number; seed?: number };
export function flower(c: Ink, x: number, y: number, r: number, { n = 6, inner = C.fuchsia, outer = C.pink, center = C.amber, turn = 0, w = 3, seed = 1 }: FlowerOptions = {}) {
  const next = random(seed * 37 + 5), petals = Array.from({ length: n }, (_, i) => ({ angle: turn + (i * TAU) / n + (next() - 0.5) * 0.12, length: r * (0.9 + next() * 0.16) })), spread = Math.sin(Math.PI / n);
  for (const layer of [0, 1]) petals.forEach(({ angle, length }, i) => {
    if (i % 2 !== layer) return;
    glass(c, petal(x, y, angle, length, length * spread * 1.14), mix(outer, "#fff2d8", next() * 0.22), { w });
    glass(c, petal(x, y, angle, length * 0.55, length * spread * 0.56), mix(inner, outer, next() * 0.25), { w: w * 0.7 });
  });
  glass(c, disc(x, y, r * 0.17, 24), center, { w: w * 0.8, streaks: false });
  c.fillStyle = C.lead;
  for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x + Math.cos(i * 2.4) * r * 0.075, y + Math.sin(i * 2.4) * r * 0.075, r * 0.018, 0, TAU); c.fill(); }
}
/** Broken rings that close towards the center. */
export function rose(c: Ink, x: number, y: number, r: number, { inner = C.fuchsia, outer = C.pink, w = 3, seed = 1 } = {}) {
  const next = random(seed * 91 + 3);
  [[1, 6, 0.62], [0.68, 5, 0.36], [0.42, 4, 0.16], [0.2, 1, 0]].forEach(([outside, n, inside], ring) => {
    const turn = next() * TAU;
    for (let i = 0; i < n; i++) {
      const a = turn + (i * TAU) / n, b = a + (TAU / n) * 1.04, shape: Shape = [];
      for (let q = 0; q <= 9; q++) { const t = q / 9, angle = lerp(a, b, t), out = r * outside * (1 + 0.085 * Math.sin(t * Math.PI)); shape.push([x + Math.cos(angle) * out, y + Math.sin(angle) * out]); }
      if (inside) for (let q = 9; q >= 0; q--) { const angle = lerp(a, b, q / 9) + 0.16; shape.push([x + Math.cos(angle) * r * inside, y + Math.sin(angle) * r * inside]); }
      glass(c, shape, mix(outer, inner, (ring / 3) * 0.85 + next() * 0.2), { w: w * (1 - ring * 0.1) });
    }
  });
}
export function leaf(c: Ink, x: number, y: number, angle: number, length: number, width: number, { color = C.leaf, w = 2.8 } = {}) {
  const cos = Math.cos(angle), sin = Math.sin(angle), at = (u: number, v: number): Point => [x + u * cos - v * sin, y + u * sin + v * cos], spine: Shape = [], one: Shape = [], other: Shape = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, bend = Math.sin(t * Math.PI) * length * 0.16, half = Math.sin(Math.pow(t, 0.8) * Math.PI) * width;
    spine.push(at(t * length, bend)); one.push(at(t * length, bend + half)); other.push(at(t * length, bend - half));
  }
  const back = [...spine].reverse();
  glass(c, [...one, ...back], mix(color, C.moss, 0.3), { w });
  glass(c, [...other, ...back], mix(color, C.lime, 0.32), { w });
}
export function stem(c: Ink, points: Shape, w = 5, color = C.moss) {
  const line = curve(points, 12);
  lead(c, line, w * 1.7, true);
  c.strokeStyle = color; c.lineWidth = w * 0.8; trace(c, line, true); c.stroke();
}
/** A hanging bunch of wisteria. */
export function wisteria(c: Ink, x: number, y: number, length: number, width: number, { color = C.mauve, w = 2, seed = 1 } = {}) {
  const next = random(seed * 53 + 1), rows = 9;
  for (let row = 0; row < rows; row++) {
    const t = row / (rows - 1), wide = width * (0.45 + 0.75 * Math.sin((0.18 + t * 0.82) * Math.PI)) * (1 - t * 0.35), n = Math.max(1, Math.round(wide / (width * 0.3)));
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) - 0.5 : 0, px = x + u * wide * 1.5, py = y + t * length + Math.abs(u) * width * 0.25, r = width * 0.3 * (1 - t * 0.4);
      glass(c, curve([[px - r, py - r * 0.3], [px, py - r * 0.8], [px + r, py - r * 0.3], [px + r * 0.5, py + r * 0.8], [px - r * 0.5, py + r * 0.8]], 4, true), mix(color, "#d7bdf3", next() * 0.75 + (1 - t) * 0.2), { w, streaks: false });
    }
  }
}
