/**
 * Everything that looks sewn comes from here. A figure is a list of stitches,
 * so drawing it partway is drawing the first part of the list. Canvas only: no
 * React, no document access beyond `createCanvas`, no artwork files.
 */
export type Point = [number, number];
/** x1, y1, x2, y2, width, color. A "knot" uses x1, y1 as center and x2 as rotation. */
export type Stitch = [number, number, number, number, number, string, "knot"?];
export type Context = CanvasRenderingContext2D;

export const TAU = Math.PI * 2;
export const C = {
  cloth: "#f1f4f5", blue: "#143c69", deepBlue: "#0b2747",
  red: "#d3203b", wine: "#97112f", pink: "#f4759b", blush: "#fcc3d0",
  gold: "#f2a92b", honey: "#c97a12", white: "#fbfcfd", mist: "#b9cbdc", sky: "#7db2dc",
  leaf: "#3f7a5a", lightLeaf: "#8fb872",
} as const;

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
/** Seeded, so the same order always embroiders the same flowers. */
export const random = (seed: number) => () => ((seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9) | 0) >>> 0) / 4294967296;
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const isLight = (hex: string) => channels(hex)[1] > 150;
export const mix = (from: string, to: string, t: number) => {
  const target = channels(to);
  return `#${channels(from).map((v, i) => Math.round(lerp(v, target[i], clamp(t))).toString(16).padStart(2, "0")).join("")}`;
};
const shades = new Map<string, string>();
/** Negative darkens, positive lightens. */
function shade(hex: string, amount: number) {
  const k = Math.trunc(amount * 20) / 20;
  const key = hex + k;
  let value = shades.get(key);
  if (!value) shades.set(key, value = mix(hex, k < 0 ? "#000000" : "#ffffff", Math.abs(k)));
  return value;
}

export function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas;
}
export const contextOf = (canvas: HTMLCanvasElement) => canvas.getContext("2d")!;

/** Shadow, body and a highlight that depends on the angle of the thread. */
export function drawStitch(c: Context, [x1, y1, x2, y2, w, color, kind]: Stitch) {
  if (kind) {
    c.fillStyle = "rgba(5,20,40,.28)"; c.beginPath(); c.arc(x1 + w * 0.16, y1 + w * 0.3, w, 0, TAU); c.fill();
    c.fillStyle = shade(color, -0.22); c.beginPath(); c.arc(x1, y1, w, 0, TAU); c.fill();
    c.strokeStyle = shade(color, 0.12); c.lineWidth = w * 0.42; c.beginPath(); c.arc(x1, y1, w * 0.62, x2, x2 + 4.6); c.stroke();
    c.strokeStyle = shade(color, 0.5); c.lineWidth = w * 0.26; c.beginPath(); c.arc(x1 - w * 0.12, y1 - w * 0.16, w * 0.36, 3.4, 5.4); c.stroke();
    return;
  }
  const light = 0.5 + 0.5 * Math.cos(2 * (Math.atan2(y2 - y1, x2 - x1) - 0.55));
  const pale = Math.min(...channels(color)) > 225 ? 0.45 : 1;
  c.lineCap = "round";
  c.strokeStyle = "rgba(5,20,40,.2)"; c.lineWidth = w * 1.1; c.beginPath(); c.moveTo(x1 + w * 0.18, y1 + w * 0.42); c.lineTo(x2 + w * 0.18, y2 + w * 0.42); c.stroke();
  c.strokeStyle = shade(color, (-0.2 + light * 0.2) * pale); c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  const length = Math.hypot(x2 - x1, y2 - y1) || 1;
  const side = x2 - x1 > 0 ? -1 : 1;
  const ox = (-(y2 - y1) / length) * w * 0.16 * side;
  const oy = ((x2 - x1) / length) * w * 0.16 * side;
  c.strokeStyle = shade(color, 0.1 + light * 0.36); c.lineWidth = w * 0.42;
  c.beginPath(); c.moveTo(lerp(x1, x2, 0.1) + ox, lerp(y1, y2, 0.1) + oy); c.lineTo(lerp(x1, x2, 0.9) + ox, lerp(y1, y2, 0.9) + oy); c.stroke();
}

/** Running stitch, or backstitch when there is no gap, along a list of points. */
export function along(points: Point[], { length = 9, gap = 4, w = 2.4, color = C.red as string } = {}): Stitch[] {
  const out: Stitch[] = [];
  let done = 0, on = true, goal = length, start = points[0];
  for (let i = 1; i < points.length; i++) {
    let [x, y] = points[i - 1];
    const [x1, y1] = points[i];
    let left = Math.hypot(x1 - x, y1 - y);
    while (left > 0) {
      const step = Math.min(left, goal - done), t = step / left;
      x = lerp(x, x1, t); y = lerp(y, y1, t); left -= step; done += step;
      if (done >= goal - 1e-6) {
        if (on) out.push([start[0], start[1], x, y, w, color]);
        on = gap ? !on : true; goal = on ? length : gap; done = 0; start = [x, y];
      }
      if (step === 0) break;
    }
  }
  return out;
}
/** Smooth curve through every point (Catmull-Rom). */
export function curve(points: Point[], detail = 14): Point[] {
  const out: Point[] = [], p = [points[0], ...points, points[points.length - 1]];
  const at = (k: 0 | 1, i: number, t: number) => {
    const a = p[i - 1][k], b = p[i][k], c = p[i + 1][k], d = p[i + 2][k];
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  };
  for (let i = 1; i < p.length - 2; i++) for (let j = 0; j < detail; j++) out.push([at(0, i, j / detail), at(1, i, j / detail)]);
  out.push(points[points.length - 1]);
  return out;
}
export const circle = (x: number, y: number, r: number, from = 0, to = TAU, n = 80): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = lerp(from, to, i / n); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
export const stem = (points: Point[], w: number, color: string): Stitch[] => along(points, { length: 8, gap: 0, w, color }).map((s, i) => {
  const k = i % 2 ? 0.35 : -0.35;
  return [s[0] - k * w, s[1] + k, s[2] + k * w, s[3] - k, w, i % 3 ? color : mix(color, C.lightLeaf, 0.3)];
});

/** Long and short stitch, from the center to the tip, changing color on the way. */
function petal(x: number, y: number, angle: number, length: number, half: number, c0: string, c1: string, r: () => number, w: number): Stitch[] {
  const out: Stitch[] = [], rows = Math.max(6, Math.round((half * 2) / (w * 0.8))), ca = Math.cos(angle), sa = Math.sin(angle);
  const profile = (t: number) => { const k = clamp(t / 0.7); return (0.16 + 0.84 * k * k * (3 - 2 * k)) * (1 - 0.1 * clamp((t - 0.75) / 0.25)); };
  const at = (u: number, t: number): Point => {
    const bx = t * length * (1 - 0.2 * Math.pow(Math.abs(u), 2.4) - 0.05 * Math.exp(-u * u * 30)), by = u * half * profile(t);
    return [x + bx * ca - by * sa, y + bx * sa + by * ca];
  };
  for (const [from, to, tint] of [[0.6, 1, 1], [0.3, 0.76, 0.5], [0.05, 0.46, 0]]) for (let i = 0; i <= rows; i++) {
    const u = (i / rows) * 2 - 1, end = to - (to < 1 ? r() * 0.12 : 0), start = from + r() * 0.1;
    out.push([...at(u, start), ...at(u, end), w, mix(c0, c1, tint * 0.85 + r() * 0.18)]);
  }
  return out;
}
export type FlowerOptions = { n?: number; c0?: string; c1?: string; cc?: string; turn?: number; s?: number; w?: number };
export function flower(x: number, y: number, R: number, { n = 5, c0 = C.wine, c1 = C.pink, cc = C.gold, turn = 0, s = 1, w = 1.7 }: FlowerOptions = {}): Stitch[] {
  const r = random(s * 991 + 7), out: Stitch[] = [];
  for (let i = 0; i < n; i++) out.push(...petal(x, y, turn + (i * TAU) / n + (r() - 0.5) * 0.14, R * (0.92 + r() * 0.14), R * Math.sin(Math.PI / n) * 0.98, c0, c1, r, w));
  for (let i = 0; i < n * 3; i++) {
    const a = r() * TAU, d = R * (0.1 + r() * 0.2);
    out.push([x + Math.cos(a) * d * 0.5, y + Math.sin(a) * d * 0.5, x + Math.cos(a) * d * 1.5, y + Math.sin(a) * d * 1.5, 0.9, mix(cc, "#ffffff", 0.3)]);
  }
  for (let i = 0; i < (R > 26 ? 11 : 6); i++) {
    const a = i * 2.4, d = R * 0.065 * Math.sqrt(i);
    out.push([x + Math.cos(a) * d, y + Math.sin(a) * d, r() * 6, 0, Math.max(1.5, R * 0.058), i % 3 ? cc : mix(cc, C.honey, 0.5), "knot"]);
  }
  return out;
}
/** Woven rose: curved stitches in a spiral, from the edge to the heart. */
export function rose(x: number, y: number, R: number, { c0 = C.wine, c1 = C.pink, s = 1, w = 3 }: Pick<FlowerOptions, "c0" | "c1" | "s" | "w"> = {}): Stitch[] {
  const r = random(s * 577 + 3), out: Stitch[] = [];
  for (let d = R; d > w * 0.4; d -= w * 0.74) {
    const m = Math.max(4, Math.round((TAU * d) / (R * 0.5 + 6))), turn = r() * TAU, color = mix(c0, c1, Math.pow(d / R, 0.8) * 0.9 + r() * 0.1);
    for (let i = 0; i < m; i++) for (let j = 0; j < 3; j++) {
      const a = turn + (i * TAU) / m, b = a + (TAU / m) * 1.12;
      const at = (t: number): Point => { const e = d + Math.sin(t * Math.PI) * w * 0.5; return [x + Math.cos(lerp(a, b, t)) * e, y + Math.sin(lerp(a, b, t)) * e]; };
      out.push([...at(j / 3), ...at((j + 1) / 3), w, mix(color, i % 2 ? "#ffffff" : c0, 0.08)]);
    }
  }
  return out;
}
export function leaf(x: number, y: number, angle: number, length: number, half: number, { c0 = C.leaf as string, c1 = C.lightLeaf as string, w = 1.7 } = {}): Stitch[] {
  const out: Stitch[] = [], ca = Math.cos(angle), sa = Math.sin(angle);
  const at = (u: number, v: number): Point => [x + u * ca - v * sa, y + u * sa + v * ca];
  for (let t = 0.98; t > 0.04; t -= (w * 0.8) / length) for (const side of [-1, 1]) {
    const spread = Math.sin(Math.PI * Math.pow(t, 0.85)) * half;
    out.push([...at(t * length * 0.93, 0), ...at(Math.min(length, t * length + spread * 0.62), side * spread), w, mix(c0, c1, side > 0 ? 0.15 + t * 0.25 : 0.55 + t * 0.35)]);
  }
  return out;
}
export const knots = (x: number, y: number, n: number, spread: number, color: string, r: () => number, w = 2.6): Stitch[] => Array.from({ length: n }, () => {
  const a = r() * TAU, e = Math.sqrt(r()) * spread;
  return [x + Math.cos(a) * e, y + Math.sin(a) * e, r() * 6, 0, w * (0.8 + r() * 0.4), color, "knot"];
});
export function daisy(x: number, y: number, R: number, { n = 9, color = C.white as string, cc = C.gold as string, turn = 0 } = {}): Stitch[] {
  const out: Stitch[] = [];
  for (let i = 0; i < n; i++) for (const k of [-1, 0, 1]) {
    const a = turn + (i * TAU) / n, b = a + k * 0.17, reach = R * (k ? 0.9 : 1);
    out.push([x + Math.cos(a) * R * 0.2, y + Math.sin(a) * R * 0.2, x + Math.cos(b) * reach, y + Math.sin(b) * reach, Math.max(1.5, R * 0.13), k ? color : mix(color, C.mist, 0.25)]);
  }
  for (let i = 0; i < 6; i++) { const d = R * 0.07 * Math.sqrt(i); out.push([x + Math.cos(i * 2.4) * d, y + Math.sin(i * 2.4) * d, i, 0, Math.max(1.4, R * 0.1), cc, "knot"]); }
  return out;
}

/* Sewn lettering: works with any name because it reads the drawn glyphs. */
const setFont = (font: string, size: number) => font.replace("$", String(size));
export function textWidth(text: string, size: number, font: string) {
  const c = contextOf(createCanvas(8, 8));
  c.font = setFont(font, size);
  return c.measureText(text).width;
}
function glyphMask(text: string, font: string, size: number) {
  const width = textWidth(text, size, font), w = Math.ceil(width + size * 0.9), h = Math.ceil(size * 1.7), c = contextOf(createCanvas(w, h));
  c.font = setFont(font, size); c.textBaseline = "alphabetic"; c.fillStyle = "#000"; c.fillText(text, size * 0.4, size * 1.15);
  const { data } = c.getImageData(0, 0, w, h);
  return { w, h, ox: size * 0.4, base: size * 1.15, alpha: (i: number, j: number) => (i >= 0 && j >= 0 && i < w && j < h ? data[(j * w + i) * 4 + 3] : 0) };
}
/** Satin fill: parallel threads clipped by the letter. */
export function satin(text: string, x: number, y: number, size: number, font: string, { angle = -0.3, step = 1.55, w = 2, color = C.red as string, color2 = "", max = 22 } = {}): Stitch[] {
  const mask = glyphMask(text, font, size), r = random(36), out: Stitch[] = [], dx = Math.cos(angle), dy = Math.sin(angle);
  const fine = size > 150 ? 1 : 0.5, reach = Math.hypot(mask.w, mask.h) / 2, cx = mask.w / 2, cy = mask.h / 2;
  for (let v = -reach; v < reach; v += step) {
    let from: number | null = null;
    for (let u = -reach; u < reach; u += fine) {
      const inside = mask.alpha(Math.trunc(cx + dx * u - dy * v), Math.trunc(cy + dy * u + dx * v)) > 110;
      if (inside) { from ??= u; continue; }
      if (from === null) continue;
      const start: number = from, length = u - start, n = Math.max(1, Math.round(length / max));
      from = null;
      if (length < 0.7) continue;
      for (let i = 0, a = start; i < n; i++) {
        const b = i === n - 1 ? u : start + (length * (i + 1)) / n + (r() - 0.5) * max * 0.5, q = v + (r() - 0.5) * 0.25;
        const at = (k: number): Point => [cx + dx * k - dy * q - mask.ox + x, cy + dy * k + dx * q - mask.base + y];
        const height = clamp((at((a + b) / 2)[1] - (y - size * 0.8)) / size);
        out.push([...at(a), ...at(b), w, color2 ? mix(color, color2, height + (r() - 0.5) * 0.12) : r() > 0.85 ? mix(color, "#ffffff", 0.1) : color]);
        a = b;
      }
    }
  }
  return out.sort((a, b) => a[0] + a[2] - (b[0] + b[2]));
}
/** Cross stitch: the letter at low resolution, one X per cell, centered on cx, cy. */
export function crossStitch(text: string, cx: number, cy: number, rows: number, cell: number, font: string, { color = C.red as string, color2 = "" } = {}) {
  const mask = glyphMask(text, font, rows * 1.38), cells: Point[] = [];
  for (let i = 0; i < mask.w; i++) for (let j = 0; j < mask.h; j++) if (mask.alpha(i, j) > 118) cells.push([i, j]);
  const xs = cells.map((p) => p[0]), ys = cells.map((p) => p[1]);
  const x0 = Math.min(...xs), columns = Math.max(...xs) - x0 + 1, y0 = Math.min(...ys), height = Math.max(...ys) - y0 + 1;
  const left = cx - (columns * cell) / 2, top = cy - (height * cell) / 2, g = cell * 0.13, w = cell * 0.36, stitches: Stitch[] = [];
  for (const [i, j] of cells) {
    const X = left + (i - x0) * cell, Y = top + (j - y0) * cell, tone = color2 ? mix(color, color2, (j - y0) / (height - 1 || 1)) : color;
    stitches.push([X + g, Y + cell - g, X + cell - g, Y + g, w, mix(tone, "#000000", 0.1)], [X + g, Y + g, X + cell - g, Y + cell - g, w, tone]);
  }
  return { stitches, width: columns * cell };
}

const weaves = new Map<string, [HTMLCanvasElement, number]>();
/** Woven ground. `aida` is the cell of a cross-stitch canvas with its holes. */
export function drawCloth(c: Context, w: number, h: number, base: string, { cell = 3, aida = 0 } = {}) {
  const key = [base, cell, aida].join();
  let weave = weaves.get(key);
  if (!weave) {
    const size = aida ? aida * 12 : 144, canvas = createCanvas(size * 2, size * 2), t = contextOf(canvas), r = random(17), light = isLight(base);
    t.scale(2, 2); t.fillStyle = base; t.fillRect(0, 0, size, size);
    if (aida) for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) {
      const X = i * aida, Y = j * aida;
      t.fillStyle = light ? "rgba(255,255,255,.75)" : "rgba(255,255,255,.05)"; t.fillRect(X + aida * 0.16, Y + aida * 0.16, aida * 0.68, aida * 0.68);
      t.fillStyle = light ? "rgba(20,50,90,.2)" : "rgba(0,10,25,.42)"; t.beginPath(); t.arc(X, Y, aida * 0.15, 0, TAU); t.arc(X + aida, Y, aida * 0.15, 0, TAU); t.fill();
    } else for (let j = 0; j < size / cell; j++) for (let i = 0; i < size / cell; i++) {
      const over = (i + j) % 2, k = 0.5 + r() * 0.8;
      t.fillStyle = over ? `rgba(255,255,255,${(light ? 0.55 : 0.07) * k})` : `rgba(8,30,60,${(light ? 0.075 : 0.2) * k})`;
      t.fillRect(i * cell, j * cell, cell * (over ? 0.96 : 0.8), cell * (over ? 0.8 : 0.96));
    }
    weaves.set(key, weave = [canvas, size]);
  }
  c.save(); c.scale(0.5, 0.5); c.fillStyle = c.createPattern(weave[0], "repeat")!; c.fillRect(0, 0, w * 2, h * 2); c.restore();
}
/** Soft folds so the cloth does not look flat. */
export function drawFolds(c: Context, w: number, h: number, strength: number, light: boolean) {
  for (const [a, b, d, e] of [[0.05, 0, 0.55, 0.3], [0.75, 0.1, 0.5, 0.5], [0.35, 0.75, 0.7, 0.4]]) {
    const glow = c.createRadialGradient(w * a, h * b, 0, w * a, h * b, Math.max(w, h) * d);
    glow.addColorStop(0, light ? `rgba(255,255,255,${0.5 * e * strength})` : `rgba(120,175,225,${0.42 * e * strength})`); glow.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = glow; c.fillRect(0, 0, w, h);
  }
  const fall = c.createLinearGradient(0, 0, w, h);
  for (const [at, onLight, onDark] of [[0, 0, 0], [0.62, 0.05, 0.16], [0.7, 0.015, 0.05], [1, 0.09, 0.24]]) fall.addColorStop(at, `rgba(8,30,60,${(light ? onLight : onDark) * strength})`);
  c.fillStyle = fall; c.fillRect(0, 0, w, h);
}
