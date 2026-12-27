/** Colored glass and lead, drawn on a canvas. Everything in this design is made of these two. */
export type Point = [number, number];
export type Shape = Point[];
export type Ink = CanvasRenderingContext2D;

export const TAU = Math.PI * 2;
export const TITLE = "Federo", BODY = "Figtree";
export const C = {
  night: "#1a1524", lead: "#14101b", plaster: "#ead9c6", ink: "#3a2333", cream: "#fbeed6", amber: "#f6b13d", pink: "#ee6f9b", fuchsia: "#c92a6b", coral: "#f4785a",
  mauve: "#a779d6", sky: "#6cb7dd", teal: "#5cc0a4", leaf: "#4e9d62", moss: "#2b6b4f", lime: "#b5cc5a", milk: "#fff3df",
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
export const ease = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t); };
/** The same numbers every time for the same seed, so a piece never changes when it is drawn again. */
export const random = (seed: number) => () => ((seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9) | 0) >>> 0) / 4294967296;
export const rgb = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
export const toHex = (channels: number[]) => `#${channels.map((value) => Math.round(clamp(value, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
export const mix = (a: string, b: string, t: number) => { const to = rgb(b); return toHex(rgb(a).map((value, i) => lerp(value, to[i], clamp(t)))); };
export const isPale = (color: string) => rgb(color)[1] > 120;

export function newCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(width)); canvas.height = Math.max(1, Math.ceil(height));
  return canvas;
}
/** Pixels per CSS pixel of the pieces kept in memory. */
export const density = () => Math.min(1.6, window.devicePixelRatio || 1);

/** A smooth line through the points. */
export function curve(points: Shape, steps = 10, closed = false): Shape {
  const result: Shape = [], n = points.length;
  const at = (i: number) => (closed ? points[(i + n) % n] : points[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < steps; j++) {
    const t = j / steps, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const axis = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
    result.push([axis(0), axis(1)]);
  }
  if (!closed) result.push(points[n - 1]);
  return result;
}
export const disc = (x: number, y: number, r: number, n = 48): Shape => Array.from({ length: n }, (_, i) => [x + Math.cos((i * TAU) / n) * r, y + Math.sin((i * TAU) / n) * r]);
/** A slice of a ring, from angle `a` to `b`. */
export function wedge(x: number, y: number, inner: number, outer: number, a: number, b: number, n = 6): Shape {
  const side = (r: number, i: number): Point => { const t = lerp(a, b, i / n); return [x + Math.cos(t) * r, y + Math.sin(t) * r]; };
  return [...Array.from({ length: n + 1 }, (_, i) => side(outer, i)), ...Array.from({ length: n + 1 }, (_, i) => side(inner, n - i))];
}
/** A window opening with a round top. */
export function arch(x: number, y: number, w: number, h: number, rise = 0.5): Shape {
  const r = w / 2, top = r * rise * 2;
  return [...Array.from({ length: 25 }, (_, i): Point => { const a = Math.PI + (Math.PI * i) / 24; return [x + r + Math.cos(a) * r, y + top + Math.sin(a) * top]; }), [x + w, y + h], [x, y + h]];
}
export const box = (x: number, y: number, w: number, h: number): Shape => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
export function bounds(shape: Shape) {
  const xs = shape.map(([x]) => x), ys = shape.map(([, y]) => y), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
export function trace(c: Ink, shape: Shape, open = false) {
  c.beginPath();
  shape.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (!open) c.closePath();
}
/** Draws only inside a shape. */
export function within(c: Ink, shape: Shape, draw: () => void) { c.save(); trace(c, shape); c.clip(); draw(); c.restore(); }

/** Lead came: a dark line with a thread of light. */
export function lead(c: Ink, shape: Shape, w = 3.2, open = false) {
  c.lineJoin = c.lineCap = "round"; c.strokeStyle = C.lead; c.lineWidth = w;
  trace(c, shape, open); c.stroke();
  c.save(); c.translate(-w * 0.12, -w * 0.16); c.strokeStyle = "rgba(190,178,205,.30)"; c.lineWidth = w * 0.2;
  trace(c, shape, open); c.stroke(); c.restore();
}

let grain = 1;
/** Every window starts its streaks from the same place, so it looks the same each time it is painted. */
export const restartGrain = () => { grain = 1; };
export type GlassOptions = { w?: number; streaks?: boolean; shine?: number; area?: { x: number; y: number; w: number; h: number } };

/** One piece of glass: its color, a brighter point, streaks and a shaded edge. `w` is its lead; 0 leaves it out. */
export function glass(c: Ink, shape: Shape, color: string, { w = 3.2, streaks = true, shine = 1, area = bounds(shape) }: GlassOptions = {}) {
  const next = random((grain = (grain * 31 + 7) % 99991)), { x, y, w: width, h: height } = area, size = Math.max(width, height);
  if (size < 1) return;
  within(c, shape, () => {
    const fill = () => c.fillRect(x - 1, y - 1, width + 2, height + 2);
    c.fillStyle = color; fill();
    const gx = x + width * (0.25 + next() * 0.5), gy = y + height * (0.2 + next() * 0.5), light = c.createRadialGradient(gx, gy, 0, gx, gy, size * 0.75);
    light.addColorStop(0, mix(color, "#fffbe8", 0.42 * shine)); light.addColorStop(0.45, color); light.addColorStop(1, mix(color, "#12061c", 0.34));
    c.globalAlpha = 0.92; c.fillStyle = light; fill();
    if (streaks) {
      const angle = next() * 3.14, dx = Math.cos(angle), dy = Math.sin(angle);
      c.lineCap = "round";
      for (let i = 0; i < 7; i++) {
        const off = (next() - 0.5) * size, cx = x + width / 2 - dy * off, cy = y + height / 2 + dx * off, bow = (next() - 0.5) * size * 0.3;
        c.globalAlpha = 0.1 + next() * 0.13; c.strokeStyle = next() > 0.4 ? "#fff6dc" : mix(color, "#1a0820", 0.55); c.lineWidth = size * (0.015 + next() * 0.07);
        c.beginPath(); c.moveTo(cx - dx * size, cy - dy * size);
        c.bezierCurveTo(cx - dx * size * 0.3 - dy * bow, cy - dy * size * 0.3 + dx * bow, cx + dx * size * 0.3 + dy * bow, cy + dy * size * 0.3 - dx * bow, cx + dx * size, cy + dy * size);
        c.stroke();
      }
    }
    c.globalAlpha = 0.34; c.strokeStyle = "#1a0a1e"; c.lineWidth = w * 2.6; trace(c, shape); c.stroke();
  });
  if (w) lead(c, shape, w);
}

/** A field of large pieces whose color depends on where they are; `u` and `v` go from 0 to 1. */
export function mesh(c: Ink, { x, y, w, h }: { x: number; y: number; w: number; h: number }, columns: number, rows: number, colorAt: (u: number, v: number, chance: number) => string, { seed = 1, line = 2.6 } = {}) {
  const next = random(seed * 17 + 3), jitter = () => (next() - 0.5) * 0.64;
  const corners = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: columns + 1 }, (_, i): Point => [
    x + (w * i) / columns + (i % columns ? (jitter() * w) / columns : 0), y + (h * j) / rows + (j % rows ? (jitter() * h) / rows : 0),
  ]));
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    glass(c, [corners[j][i], corners[j][i + 1], corners[j + 1][i + 1], corners[j + 1][i]], colorAt((i + 0.5) / columns, (j + 0.5) / rows, next()), { w: line });
  }
}

const widths = new Map<string, number>();
let ruler: Ink | null = null;
export const fontOf = (size: number, family = TITLE) => `${family === BODY ? 500 : 400} ${size}px ${family}, sans-serif`;
export function widthOf(text: string, size: number, family = TITLE) {
  const key = `${family}|${text}`;
  if (!widths.has(key)) {
    ruler ??= newCanvas(1, 1).getContext("2d")!;
    ruler.font = fontOf(100, family);
    widths.set(key, ruler.measureText(text).width);
  }
  return (widths.get(key)! * size) / 100;
}
/** Text cut in glass, each letter from another sheet. It works with any name, number or month. */
export function letters(c: Ink, text: string, x: number, y: number, size: number, { colors = [C.milk, "#ffd98f", C.pink], w = Math.max(2, size * 0.062), seed = 1 } = {}) {
  const width = widthOf(text, size), scale = density() * 1.2, pad = size * 0.3, sheet = newCanvas((width + 2 * pad) * scale, size * 1.9 * scale), d = sheet.getContext("2d")!, next = random(seed * 7 + text.length), all = [...text];
  d.scale(scale, scale); d.font = fontOf(size); d.fillStyle = "#fff"; d.fillText(text, pad, size * 1.25);
  d.globalCompositeOperation = "source-atop";
  let left = pad - size * 0.06;
  all.forEach((_, i) => {
    const right = i === all.length - 1 ? width + 2 * pad : pad + widthOf(all.slice(0, i + 1).join(""), size) - size * 0.01;
    glass(d, box(left, 0, right - left, size * 1.9), mix(colors[(i * 2 + seed) % colors.length], "#fff4da", next() * 0.18), { w: 0, shine: 0.8 });
    left = right;
  });
  c.save(); c.textAlign = "left"; c.textBaseline = "alphabetic"; c.lineJoin = "round"; c.font = fontOf(size); c.strokeStyle = C.lead; c.lineWidth = w * 1.5; c.strokeText(text, x, y);
  c.drawImage(sheet, x - pad, y - size * 1.25, sheet.width / scale, sheet.height / scale);
  c.lineWidth = w * 0.55; c.strokeText(text, x, y); c.strokeStyle = "rgba(200,188,215,.22)"; c.lineWidth = w * 0.16; c.strokeText(text, x - w * 0.1, y - w * 0.1); c.restore();
  sheet.width = sheet.height = 0;
}
