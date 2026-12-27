/** Colored paper, cut, folded and layered. Each piece is cut once and then only moved. */
export type Ink = CanvasRenderingContext2D;
export type Point = [number, number];
export const TAU = Math.PI * 2;
export const TITLE = '"Elsie Swash Caps"', BODY = "Figtree";
export const CREAM = "#fffaf2";

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
export const ease = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t); };
/** The part of `value` between `from` and `to`, eased. */
export const part = (value: number, from: number, to: number) => ease((value - from) / (to - from));
export const random = (seed: number) => () => ((seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9) | 0) >>> 0) / 4294967296;
const rgb = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => { const to = rgb(b); return `#${rgb(a).map((value, i) => Math.round(lerp(value, to[i], clamp(t))).toString(16).padStart(2, "0")).join("")}`; };
const shaded = (color: string, t: number) => mix(color, "#3a0a30", t), lit = (color: string, t: number) => mix(color, "#ffffff", t);

/** A cut piece, stored at twice its size. */
export type Piece = { canvas: HTMLCanvasElement; w: number; h: number };
const SHARP = 2;
export function newCanvas(w: number, h: number) { const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.ceil(w)); canvas.height = Math.max(1, Math.ceil(h)); return canvas; }
export function cut(w: number, h: number, draw: (c: Ink) => void): Piece {
  const canvas = newCanvas(w * SHARP, h * SHARP), c = canvas.getContext("2d")!;
  c.scale(SHARP, SHARP); draw(c);
  return { canvas, w, h };
}
/** Puts a piece with its anchor (`ax`, `ay`, from 0 to 1) at a point. */
export function place(c: Ink, { canvas, w, h }: Piece, x: number, y: number, scale = 1, angle = 0, ax = 0.5, ay = 0.5) {
  if (scale <= 0.01) return;
  c.save(); c.translate(x, y); if (angle) c.rotate(angle); c.drawImage(canvas, -w * scale * ax, -h * scale * ay, w * scale, h * scale); c.restore();
}
/** Shadows are not scaled by the canvas, so a piece asks for them at its own size. */
export const shadow = (c: Ink, blur = 6, y = 4, alpha = 0.34) => { c.shadowColor = `rgba(20,8,30,${alpha})`; c.shadowBlur = blur * SHARP; c.shadowOffsetY = y * SHARP; c.shadowOffsetX = y * 0.4 * SHARP; };
export const flat = (c: Ink) => { c.shadowColor = "transparent"; c.shadowBlur = c.shadowOffsetX = c.shadowOffsetY = 0; };

/** A petal folded in half, with a lighter tip. */
function petal(c: Ink, length: number, width: number, color: string, { shine = 1, blur = 5 } = {}) {
  const outline = () => {
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(length * 0.12, -width * 0.5, length * 0.52, -width * 1.12, length * 0.86, -width * 0.72); c.bezierCurveTo(length * 1.03, -width * 0.5, length * 1.03, -width * 0.16, length * 0.94, 0);
    c.bezierCurveTo(length * 1.03, width * 0.16, length * 1.03, width * 0.5, length * 0.86, width * 0.72); c.bezierCurveTo(length * 0.52, width * 1.12, length * 0.12, width * 0.5, 0, 0); c.closePath();
  };
  const tone = c.createLinearGradient(0, 0, length, 0); tone.addColorStop(0, shaded(color, 0.34)); tone.addColorStop(0.45, color); tone.addColorStop(1, lit(color, 0.24 * shine));
  shadow(c, blur, blur * 0.55); c.fillStyle = tone; outline(); c.fill(); flat(c);
  c.save(); outline(); c.clip(); c.fillStyle = "rgba(40,0,40,.085)"; c.fillRect(0, 0, length * 1.1, width * 1.3); c.lineWidth = 1;
  const crease = (color: string, y: number) => { c.strokeStyle = color; c.beginPath(); c.moveTo(length * 0.14, y); c.lineTo(length * 0.95, y); c.stroke(); };
  crease("rgba(255,255,255,.34)", 0); crease("rgba(60,0,40,.16)", 1);
  c.strokeStyle = "rgba(60,0,40,.07)";
  for (const side of [-1, 1]) for (const vein of [0.32, 0.62]) { c.beginPath(); c.moveTo(length * 0.2, side * width * vein * 0.2); c.quadraticCurveTo(length * 0.55, side * width * vein * 0.95, length * 0.92, side * width * vein * 0.8); c.stroke(); }
  c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = 1.4; outline(); c.stroke(); c.restore();
}
export function flower(r: number, colors: string[], { layers = [9, 8, 6], center = "#ffc53d", seed = 1, slim = 0.36 } = {}): Piece {
  return cut(r * 2.3, r * 2.3, (c) => {
    const next = random(seed * 131 + 9);
    c.translate(r * 1.15, r * 1.15);
    layers.forEach((n, i) => {
      const length = r * [1, 0.78, 0.54, 0.36][i], color = colors[i % colors.length], turn = next() * TAU;
      for (let j = 0; j < n; j++) { c.save(); c.rotate(turn + (j * TAU) / n + (next() - 0.5) * 0.1); petal(c, length * (0.94 + next() * 0.1), length * slim * (9 / n) * 0.92, color, { blur: r * 0.06, shine: 1 + i * 0.25 }); c.restore(); }
    });
    const heart = r * 0.2;
    for (let ring = 0; ring < 2; ring++) {
      const reach = heart * (1.25 - ring * 0.45);
      c.strokeStyle = ring ? lit(center, 0.35) : mix(center, "#a03a00", 0.28); c.lineWidth = r * 0.022; c.lineCap = "round";
      for (let j = 0; j < 26; j++) { const a = (j * TAU) / 26 + ring * 0.1; c.beginPath(); c.moveTo(Math.cos(a) * reach * 0.4, Math.sin(a) * reach * 0.4); c.lineTo(Math.cos(a) * reach, Math.sin(a) * reach); c.stroke(); }
    }
    shadow(c, r * 0.04, r * 0.02); c.fillStyle = center; c.beginPath(); c.arc(0, 0, heart * 0.5, 0, TAU); c.fill(); flat(c);
    c.fillStyle = "rgba(255,255,255,.4)"; c.beginPath(); c.arc(-heart * 0.12, -heart * 0.15, heart * 0.22, 0, TAU); c.fill();
  });
}
/** A rolled strip. */
export function rose(r: number, color: string, seed = 1): Piece {
  return cut(r * 2.3, r * 2.3, (c) => {
    const next = random(seed * 77 + 1), turns = 15;
    c.translate(r * 1.15, r * 1.15);
    for (let i = 0; i < turns; i++) {
      const t = i / turns, size = r * (1 - t * 0.93), a = i * 2.18 + next() * 0.3, waves = 9 - (i % 3);
      const outline = () => { c.beginPath(); for (let j = 0; j <= 72; j++) { const b = (j / 72) * TAU, e = size * (1 + 0.045 * Math.sin((b * waves) / 2 + i) + 0.03 * Math.sin(b * 3 + i * 2)); c.lineTo(Math.cos(b) * e, Math.sin(b) * e); } c.closePath(); };
      c.save(); c.translate(Math.cos(a) * r * 0.1 * (1 - t), Math.sin(a) * r * 0.1 * (1 - t)); c.rotate(a);
      const tone = c.createRadialGradient(size * 0.25, 0, size * 0.2, 0, 0, size * 1.05); tone.addColorStop(0, shaded(color, 0.42 + t * 0.1)); tone.addColorStop(0.72, shaded(color, 0.05)); tone.addColorStop(1, lit(color, 0.34));
      shadow(c, r * 0.05, r * 0.025, 0.4); c.fillStyle = tone; outline(); c.fill(); flat(c); c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 1.2; outline(); c.stroke(); c.restore();
    }
  });
}
function leafShape(c: Ink, length: number, width: number, color: string, blur: number) {
  const outline = () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(length * 0.25, -width * 1.25, length * 0.7, -width * 0.95, length, 0); c.bezierCurveTo(length * 0.7, width * 0.95, length * 0.25, width * 1.25, 0, 0); c.closePath(); };
  shadow(c, blur, blur * 0.55, 0.3); c.fillStyle = lit(color, 0.1); outline(); c.fill(); flat(c);
  c.save(); outline(); c.clip(); c.fillStyle = "rgba(0,30,30,.17)"; c.fillRect(0, 0, length, width * 1.4); c.strokeStyle = "rgba(0,40,30,.13)"; c.lineWidth = 1;
  for (let i = 1; i < 7; i++) for (const side of [-1, 1]) { c.beginPath(); c.moveTo((length * i) / 8, 0); c.quadraticCurveTo(length * (i / 8 + 0.1), side * width * 0.45, length * (i / 8 + 0.2), side * width * 0.95); c.stroke(); }
  c.strokeStyle = "rgba(255,255,255,.4)"; c.lineWidth = 1.3; c.beginPath(); c.moveTo(0, 0); c.lineTo(length, 0); c.stroke(); outline(); c.stroke(); c.restore();
}
export const leaf = (length: number, color: string, slim = 0.3): Piece => cut(length * 1.2, length * slim * 3, (c) => { c.translate(length * 0.08, length * slim * 1.5); leafShape(c, length, length * slim, color, length * 0.04); });
export function branch(length: number, color: string, { round = false, seed = 1, size = 0.29 } = {}): Piece {
  return cut(length * 1.25, length * 0.95, (c) => {
    const next = random(seed * 19 + 2), at = (t: number): Point => [length * (0.05 + t * 0.95), length * 0.475 - Math.sin(t * 2.6) * length * 0.1], pairs = 5;
    c.strokeStyle = mix(color, "#10302c", 0.35); c.lineWidth = length * 0.014; c.lineCap = "round"; c.beginPath(); for (let i = 0; i <= 30; i++) c.lineTo(...at(i / 30)); c.stroke();
    for (let i = 0; i <= pairs * 2; i++) {
      const tip = i === pairs * 2, t = tip ? 1 : 0.12 + ((i >> 1) / pairs) * 0.84, side = tip ? 0 : i % 2 ? 1 : -1, l = length * size * (1 - Math.abs(t - 0.42) * 0.75) * (0.92 + next() * 0.16);
      c.save(); c.translate(...at(t)); c.rotate(side * (round ? 1.05 : 0.85) - 0.12); leafShape(c, l, l * (round ? 0.52 : 0.34), lit(color, next() * 0.12), length * 0.016); c.restore();
    }
  });
}
/** Rounded card with its shadow, drawn in place. */
export function card(c: Ink, x: number, y: number, w: number, h: number, r: number, color = CREAM, depth = 1) {
  c.save(); c.shadowColor = "rgba(20,20,50,.34)"; c.shadowBlur = 36 * depth; c.shadowOffsetY = 18 * depth; c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); c.restore();
}
/** A folded rosette that opens like a fan, from 0 to 1. */
export function rosette(c: Ink, x: number, y: number, r: number, colors: string[], { folds = 28, open = 1, turn = 0, disc = "", core = 0.6 } = {}) {
  if (open <= 0) return;
  const total = TAU * open;
  c.save(); c.translate(x, y); c.rotate(turn - TAU / 4);
  c.save(); c.shadowColor = "rgba(20,8,30,.3)"; c.shadowBlur = 16; c.shadowOffsetY = 10; c.fillStyle = colors[0]; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * 0.985, 0, total); c.closePath(); c.fill(); c.restore();
  colors.slice(0, 2).forEach((color, ring) => {
    const out = ring ? r * 0.8 : r;
    for (const odd of [0, 1]) {
      c.fillStyle = odd ? lit(color, 0.2) : shaded(color, 0.15); c.beginPath();
      for (let i = odd; i < folds * 2; i += 2) { const a = (total * i) / (folds * 2), b = (total * (i + 1)) / (folds * 2), near = out * (odd ? 0.955 : 1), far = out * (odd ? 1 : 0.955); c.moveTo(0, 0); c.lineTo(Math.cos(a) * near, Math.sin(a) * near); c.lineTo(Math.cos(b) * far, Math.sin(b) * far); c.closePath(); }
      c.fill();
    }
  });
  const inner = r * core * clamp((open - 0.6) / 0.4);
  if (disc && inner > 1) { c.shadowColor = "rgba(40,0,40,.35)"; c.shadowBlur = 10; c.shadowOffsetY = 4; c.fillStyle = disc; c.beginPath(); for (let j = 0; j <= 96; j++) { const b = (j / 96) * TAU, e = inner * (1 + 0.022 * Math.cos(b * 24)); c.lineTo(Math.cos(b) * e, Math.sin(b) * e); } c.fill(); }
  c.restore();
}
export function envelope(w: number, color: string, lining: string): Piece {
  const h = w * 0.68;
  return cut(w + 30, h + 30, (c) => {
    const flap = (fill: string, ...points: Point[]) => { c.fillStyle = fill; c.beginPath(); points.forEach((point) => c.lineTo(...point)); c.fill(); };
    c.translate(15, 15); shadow(c, 8, 5); c.fillStyle = color; c.fillRect(0, 0, w, h); flat(c);
    flap(shaded(color, 0.07), [0, 0], [w * 0.5, h * 0.55], [0, h]); flap(shaded(color, 0.11), [w, 0], [w * 0.5, h * 0.55], [w, h]);
    shadow(c, 4, 2, 0.3); flap(shaded(color, 0.03), [0, h], [w * 0.5, h * 0.46], [w, h]); flap(lining, [0, 0], [w * 0.5, h * 0.6], [w, 0]); flat(c);
  });
}

const widths = new Map<string, number>();
let ruler: Ink | null = null;
export const fontOf = (size: number, family = TITLE) => `${family === TITLE ? 900 : 500} ${size}px ${family}, serif`;
export function widthOf(text: string, size: number, family = TITLE) {
  const key = `${family}|${text}`;
  if (!widths.has(key)) { ruler ??= newCanvas(1, 1).getContext("2d")!; ruler.font = fontOf(100, family); widths.set(key, ruler.measureText(text).width); }
  return (widths.get(key)! * size) / 100;
}
/** Centered words, as large as they fit. */
export function write(c: Ink, text: string, x: number, y: number, size: number, color: string, { family = TITLE, width = Infinity }: { family?: string; width?: number } = {}) {
  const fitted = Math.min(size, width / widthOf(text, 1, family));
  c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillStyle = color; c.font = fontOf(fitted, family); c.fillText(text, x, y);
}
/** Soft air under words that are on the scenery, so the flowers behind never compete with them. Only its shadow is seen. */
export function mist(c: Ink, x: number, y: number, w: number, h: number, color: string) {
  const { a, b } = c.getTransform(), scale = Math.hypot(a, b), away = 9000, r = Math.min(w, h) / 2;
  c.save(); c.shadowColor = color; c.shadowBlur = 20 * scale; c.shadowOffsetX = away * scale; c.fillStyle = color; c.beginPath(); c.roundRect(x - w / 2 - away, y - h / 2, w, h, r); c.fill(); c.restore();
}
/** Film grain of the paper, as a repeating tile. */
export function grain() {
  const size = 180, canvas = newCanvas(size, size), c = canvas.getContext("2d")!, dots = c.createImageData(size, size), next = random(4);
  for (let i = 0; i < size * size; i++) { const value = next(); dots.data.fill(value > 0.5 ? 255 : 0, i * 4, i * 4 + 3); dots.data[i * 4 + 3] = Math.abs(value - 0.5) * 26; }
  c.putImageData(dots, 0, 0);
  return canvas;
}
