/**
 * The desk of Olivo: sheets of paper that come up one over the other, the light
 * of a window that crosses them, and what lies on top (branches, ribbon, prints).
 */
import type { Reply, Scene as AnyScene, SceneContext } from "@/invitations/kit/scenes/stage";
import type { WeddingFacts, WeddingSceneId } from "@/invitations/kit/scenes/wedding";
import { clamp, isWide, lerp, part, picture, put, TAU, waiting, type Ink, type Look, type View } from "./common";
import { holdOf } from "../rest";

type Scene = AnyScene<WeddingFacts>;
export type Paper = "marfil" | "olivo" | "salvia";
export const PAPER: Record<Paper, string> = { marfil: "rgb(247,242,231)", olivo: "rgb(93,104,79)", salvia: "rgb(188,197,175)" };
const EDGE = 45;

/** How many pixels of the canvas each point of the page has. */
const scales = new WeakMap<Ink, number>();
export const scaleOf = (c: Ink) => scales.get(c) ?? 1;
type Picture = HTMLImageElement | HTMLCanvasElement;
const wideOf = (image: Picture) => ("naturalWidth" in image ? image.naturalWidth : 0) || image.width, highOf = (image: Picture) => ("naturalHeight" in image ? image.naturalHeight : 0) || image.height;
const reduced = new Map<string, HTMLCanvasElement>();
/** A picture at the size it is seen, reduced only once: doing it in each frame is too much for a simple phone. */
function fitted(c: Ink, key: string, image: Picture, w: number): Picture {
  const wide = Math.round(w * scaleOf(c)); if (wide >= wideOf(image) * 0.9) return image;
  const id = `${key} ${wide}`; let small = reduced.get(id);
  if (!small) { small = document.createElement("canvas"); small.width = wide; small.height = Math.max(1, Math.round(wide * highOf(image) / wideOf(image))); const to = small.getContext("2d")!; to.imageSmoothingQuality = "high"; to.drawImage(image, 0, 0, small.width, small.height); reduced.set(id, small); }
  return small;
}

/* Inks */
/** Gold foil: the shine runs over it when the light changes. */
export function foil(c: Ink, x: number, y: number, w: number, h: number, shine: number) {
  const g = c.createLinearGradient(x, y, x + w, y + h), at = shine - Math.floor(shine);
  g.addColorStop(0, "#93702c");
  for (const [d, color] of [[-0.24, "#a37c33"], [-0.10, "#c59d50"], [0, "#f6e7ba"], [0.07, "#d3ae62"], [0.22, "#987330"]] as const) { const s = lerp(-0.25, 1.25, at) + d; if (s > 0 && s < 1) g.addColorStop(s, color); }
  g.addColorStop(1, "#a88036");
  return g;
}
/** Pressed into the paper: one edge in shadow and the other one lit, by where the light comes from. */
export function pressed(c: Ink, sun: number, light: number, dark: boolean, draw: () => void, shine = 0.95) {
  const dx = lerp(0.9, -0.9, sun);
  c.save(); c.globalAlpha *= light; c.translate(-dx, -0.8); c.fillStyle = c.strokeStyle = dark ? "rgba(20,26,14,.75)" : "rgba(92,78,52,.42)"; draw(); c.translate(2 * dx, 1.7); c.fillStyle = c.strokeStyle = dark ? "rgba(255,255,255,.22)" : `rgba(255,255,255,${shine})`; draw(); c.restore();
}
/** A picture of one color, painted with another and kept. */
const tints = new Map<string, HTMLCanvasElement>();
function tinted(name: string, color: string, how: GlobalCompositeOperation = "source-in") {
  const image = picture(name), key = `${name} ${color}`;
  if (!image) return null;
  let canvas = tints.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas"); canvas.width = image.naturalWidth || image.width; canvas.height = image.naturalHeight || image.height; const c = canvas.getContext("2d")!;
    c.drawImage(image, 0, 0); c.globalCompositeOperation = how; c.fillStyle = color; c.fillRect(0, 0, canvas.width, canvas.height);
    if (how !== "source-in") { c.globalCompositeOperation = "destination-in"; c.drawImage(image, 0, 0); }
    tints.set(key, canvas);
  }
  return canvas;
}
/** An engraving. `t` prints it line by line. Returns its height. */
export function engraving(c: Ink, name: string, color: string, x: number, y: number, w: number, t: number) {
  const ink = tinted(`grabado-${name}`, color);
  if (!ink || t <= 0) return;
  const h = w * ink.height / ink.width, gap = 15, n = Math.ceil((w + h) / gap);
  c.save();
  if (t < 1) { c.beginPath(); for (let i = 0; i < n; i++) { const g = clamp(t * 1.9 - (i / n) * 0.9); if (g <= 0) continue; const a = x - h + i * gap, d = gap * g * 1.04; c.moveTo(a + h, y); c.lineTo(a + h + d, y); c.lineTo(a + d, y + h); c.lineTo(a, y + h); c.closePath(); } c.clip(); }
  c.drawImage(fitted(c, `${name} ${color}`, ink, w), x, y, w, h); c.restore();
}

/* Things that lie on the paper */
const shadows = new Map<string, HTMLCanvasElement>();
/** The shape of a thing in shadow, soft because it is kept very small. */
function shadowOf(name: string, size: number) {
  const image = picture(name), key = `${name} ${size}`;
  if (!image) return null;
  let canvas = shadows.get(key);
  if (!canvas) {
    const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height, pad = 4; canvas = document.createElement("canvas"); canvas.width = size + pad * 2; canvas.height = Math.ceil(size * h / w) + pad * 2; const c = canvas.getContext("2d")!;
    // Halved step by step, so that no leaf is lost.
    let from: CanvasImageSource = image, fw = w, fh = h;
    while (fw > size * 2) { const half = document.createElement("canvas"); half.width = Math.ceil(fw / 2); half.height = Math.ceil(fh / 2); half.getContext("2d")!.drawImage(from, 0, 0, half.width, half.height); from = half; fw = half.width; fh = half.height; }
    c.drawImage(from, pad, pad, size, canvas.height - pad * 2); c.globalCompositeOperation = "source-in"; c.fillStyle = "#2a2a1c"; c.fillRect(0, 0, canvas.width, canvas.height); shadows.set(key, canvas);
  }
  return canvas;
}
export type Lie = { x: number; y: number; w: number; turn?: number; flip?: boolean; lift?: number; light?: number };
/** Lays a branch on the paper. `x`, `y` is where its stem starts. Its shadow follows the light. */
export function lay(c: Ink, name: "rama-a" | "rama-b", { x, y, w, turn = 0, flip = false, lift = 1, light = 1 }: Lie, sun: number) {
  const image = picture(name);
  if (!image || light <= 0) return;
  const h = w * (image.naturalHeight || image.height) / (image.naturalWidth || image.width), foot = h * (name === "rama-a" ? 0.62 : 0.66), dx = lerp(9, -9, sun) * lift, dy = 9 * lift;
  const at = (ox: number, oy: number, draw: () => void) => { c.save(); c.translate(x + ox, y + oy); c.rotate(turn); c.scale(1, flip ? -1 : 1); c.translate(0, -foot); draw(); c.restore(); };
  c.save(); c.globalAlpha = light;
  for (const [size, k, dark] of [[70, 1.5, 0.26], [230, 0.55, 0.40]] as const) { const shade = shadowOf(name, size); if (!shade) continue; const pad = 4 * w / size; c.globalAlpha = dark * light; at(dx * k, dy * k, () => c.drawImage(shade, -pad, -pad, w + pad * 2, h + pad * 2)); }
  c.globalAlpha = light; at(0, 0, () => c.drawImage(fitted(c, name, image, w), 0, 0, w, h)); c.restore();
}
/** A silk ribbon that comes in from the right and ends at `x`. */
export function ribbon(c: Ink, color: string, x: number, y: number, w: number, sun: number, k = 1, flip = false, tall = 0) {
  const silk = tinted("cinta", color, "multiply");
  if (!silk) return 0;
  const long = w / k, h = tall || long * silk.height / silk.width, dx = lerp(5, -5, sun), shade = shadowOf("cinta", 150), cut = silk.width * k, draw = (image: CanvasImageSource, iw: number, ih: number, from: number) => c.drawImage(image, from, 0, iw - from, ih, 0, -h / 2, w, h);
  c.save(); c.translate(x + w, y); c.scale(-1, flip ? -1 : 1);
  if (shade) { c.save(); c.globalAlpha = 0.42; c.translate(-dx, flip ? -5 : 5); draw(shade, shade.width, shade.height, shade.width * (1 - k)); c.restore(); }
  draw(silk, silk.width, silk.height, silk.width - cut); c.restore();
  return h;
}
let blur: HTMLCanvasElement | null = null;
/** One soft square, made once: its corners and sides stretch to be the shadow of any card. A blur in each frame is too much for a simple phone. */
function softSquare() {
  if (!blur) { blur = document.createElement("canvas"); blur.width = blur.height = 120; const c = blur.getContext("2d")!; c.shadowColor = "#22200f"; c.shadowBlur = 30; c.shadowOffsetX = 200; c.fillStyle = "#000"; c.fillRect(-160, 40, 40, 40); }
  return blur;
}
/** A flat thing with straight edges, such as a card or a print, with its shadow. */
export function flat(c: Ink, x: number, y: number, w: number, h: number, color: string, sun: number, lift = 1) {
  const image = softSquare(), pad = Math.min(17 * lift, w * 0.4, h * 0.4), sx = x + lerp(6, -6, sun) * lift, sy = y + 7 * lift, xs = [sx - pad, sx + pad, sx + w - pad, sx + w + pad], ys = [sy - pad, sy + pad, sy + h - pad, sy + h + pad], cut = [0, 50, 70, 120];
  c.save(); c.globalAlpha *= 0.52; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) c.drawImage(image, cut[i], cut[j], cut[i + 1] - cut[i], cut[j + 1] - cut[j], xs[i], ys[j], xs[i + 1] - xs[i], ys[j + 1] - ys[j]); c.restore();
  c.fillStyle = color; c.fillRect(x, y, w, h);
}

/** An olive branch in line. `path` says where its stem goes; `grown` goes from 0 to 1. */
export function sprig(c: Ink, path: (t: number) => [number, number], size: number, grown: number, seed: number, leaves = 17) {
  const noise = (n: number) => { const v = Math.sin(seed * 57.3 + n * 91.7) * 43758.5; return v - Math.floor(v); };
  c.save(); c.lineCap = c.lineJoin = "round"; c.beginPath(); for (let i = 0; i <= 48 * grown; i++) { const [px, py] = path(i / 48); if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke();
  for (let i = 0; i < leaves; i++) {
    const t = 0.10 + i * (0.90 / leaves), open = clamp((grown - t) * 7); if (open <= 0) continue;
    const [px, py] = path(t), [qx, qy] = path(t + 0.01), along = Math.atan2(qy - py, qx - px), side = i % 2 ? 1 : -1, l = size * (0.155 + 0.05 * noise(i)) * (1 - 0.35 * t) * open, turn = along + side * lerp(0.95, 0.45, t) + (noise(i + 30) - 0.5) * 0.22, w = l * (0.17 + 0.05 * noise(i + 60));
    c.save(); c.translate(px, py); c.rotate(turn); c.beginPath(); c.moveTo(0, 0); c.lineTo(l * 0.10, 0); c.bezierCurveTo(l * 0.32, -w * 1.25, l * 0.72, -w, l, 0); c.bezierCurveTo(l * 0.72, w * 0.8, l * 0.34, w * 1.1, l * 0.10, 0); c.stroke(); c.beginPath(); c.moveTo(l * 0.10, 0); c.quadraticCurveTo(l * 0.5, w * 0.12, l * 0.86, 0); c.stroke(); c.restore();
    if (i % 5 === 3) { const r = size * 0.021 * open, a = turn - side * 0.9, d = size * 0.07; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + Math.cos(a) * d * 0.5, py + Math.sin(a) * d * 0.3, px + Math.cos(a) * d, py + Math.sin(a) * d); c.stroke(); c.beginPath(); c.ellipse(px + Math.cos(a) * (d + r * 1.2), py + Math.sin(a) * (d + r * 1.2), r * 1.35, r, a, 0, TAU); c.stroke(); }
  }
  c.restore();
}
/** The stem of a loose branch, and one side of a wreath. */
export const loose = (x: number, y: number, size: number, angle: number, flip = 1) => (t: number): [number, number] => { const a = t * size, b = flip * size * (0.20 * Math.sin(t * 2.5) - 0.02 * t); return [x + Math.cos(angle) * a - Math.sin(angle) * b, y + Math.sin(angle) * a + Math.cos(angle) * b]; };
export const round = (x: number, y: number, rx: number, ry: number, side: 1 | -1, from = 0.10, to = 0.86) => (t: number): [number, number] => { const a = Math.PI / 2 - side * Math.PI * lerp(from, to, t); return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; };

/* The light. One for the whole desk, so that it is the same on two sheets at once. */
type Layer = { canvas: HTMLCanvasElement; c: Ink; k: number };
let made: { W: number; full: number; fine: Layer; soft: Layer; all: Layer } | null = null, litAt = -1e9, litSun = -1, frame = 0, pace = 16;
const layer = (W: number, full: number, k: number): Layer => { const canvas = document.createElement("canvas"); canvas.width = Math.ceil(W / k); canvas.height = Math.ceil(full / k); return { canvas, c: canvas.getContext("2d")!, k }; };
/** The branch outside the window: only its shadow reaches the paper. */
function outside(c: Ink, x: number, y: number, size: number, angle: number, time: number, seed: number) {
  const noise = (n: number) => { const v = Math.sin(seed * 91.7 + n * 37.3) * 43758.5; return v - Math.floor(v); }, wind = Math.sin(time * 0.6 + seed) * 0.028 + Math.sin(time * 1.5 + seed * 3) * 0.010;
  c.save(); c.translate(x, y); c.rotate(angle + wind); c.lineWidth = size * 0.012; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(size * 0.5, size * 0.12, size, 0); c.stroke();
  for (let i = 0; i < 30; i++) { const t = 0.10 + (i / 30) * 0.92, side = i % 2 ? 1 : -1, l = size * (0.13 + 0.06 * noise(i)); c.save(); c.translate(size * t, size * 0.24 * t * (1 - t)); c.rotate(side * (0.45 + 0.5 * noise(i + 9)) + Math.sin(time * (1.2 + noise(i + 40)) + i) * 0.09); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.45, -l * 0.19, l, 0); c.quadraticCurveTo(l * 0.45, l * 0.19, 0, 0); c.fill(); c.restore(); }
  c.restore();
}
function daylight({ W, H, full }: View, sun: number, time: number) {
  const wide = isWide({ W, H, full });
  if (made?.W !== W || made.full !== full) { made = { W, full, fine: layer(W, full, 3), soft: layer(W, full, wide ? 10 : 7), all: layer(W, full, 3) }; litAt = -1e9; }
  const { fine, soft, all } = made;
  // On a phone that takes longer in each frame, the light moves in fewer of them, and the sheets keep their pace.
  if (time !== frame) { pace = lerp(pace, clamp((time - frame) * 1000, 8, 80), 0.2); frame = time; }
  if ((time - litAt) * 1000 < Math.max(30, pace * 2.5) && Math.abs(sun - litSun) < 0.02) return all.canvas;
  litAt = time; litSun = sun;
  // Three crossings of the sun from the first sheet to the last one: the pattern does not repeat from one to the next.
  const day = 0.5 - 0.5 * Math.cos(sun * Math.PI * 3), rock = Math.sin(time * 0.25) * 0.03;
  const f = fine.c, tone = `rgb(${lerp(150, 146, sun)},${lerp(160, 136, sun)},${lerp(182, 138, sun)})`; f.setTransform(1, 0, 0, 1, 0, 0); f.globalCompositeOperation = "source-over"; f.clearRect(0, 0, fine.canvas.width, fine.canvas.height); f.scale(1 / fine.k, 1 / fine.k); f.fillStyle = f.strokeStyle = tone; f.fillRect(0, 0, W, full);
  const lean = lerp(0.42, -0.42, day) + rock * 0.4, paneW = wide ? W * 0.25 : W * 0.46, paneH = full * 0.40, gap = paneW * 0.075, ox = W * lerp(0.30, 0.70, day), oy = full * (0.50 + 0.05 * Math.sin(sun * 21));
  f.save(); f.globalCompositeOperation = "destination-out"; f.transform(1, 0.10 * lerp(1, -1, day), lean, 1, ox, oy); for (let i = -1; i < 2; i++) for (let j = -1; j < 1; j++) f.fillRect(i * (paneW + gap) - paneW / 2, j * (paneH + gap) + gap / 2, paneW, paneH); f.restore();
  f.globalCompositeOperation = "source-over"; const k = wide ? full * 0.72 : full * 0.50, drift = day * W * 0.35;
  outside(f, W * 1.02 - drift * 0.4, full * lerp(0.02, 0.10, day), k, 2.35 + day * 0.3, time, 1); outside(f, -W * 0.06 + drift * 0.3, full * lerp(1.0, 0.86, day), k * 0.9, -0.75 - day * 0.2, time, 2); if (wide) outside(f, W * 0.62, -full * 0.05, k * 0.8, 1.9, time, 3);
  const s = soft.c; s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, soft.canvas.width, soft.canvas.height); s.imageSmoothingQuality = "high"; s.drawImage(fine.canvas, 0, 0, soft.canvas.width, soft.canvas.height);
  const a = all.c, w = all.canvas.width, h = all.canvas.height; a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = "source-over"; a.globalAlpha = 1; a.fillStyle = `rgb(255,${Math.round(lerp(253, 243, sun))},${Math.round(lerp(249, 227, sun))})`; a.fillRect(0, 0, w, h);
  a.imageSmoothingQuality = "high"; a.globalCompositeOperation = "multiply"; a.globalAlpha = 0.30; a.drawImage(soft.canvas, 0, 0, w, h); a.globalAlpha = 0.16; a.drawImage(fine.canvas, 0, 0, w, h);
  return all.canvas;
}
/** Which way the light comes from, for the edges and the shadows of what lies on the paper. */
const side = (sun: number) => 0.5 - 0.5 * Math.cos(sun * Math.PI * 3);

export type Place = (key: string, x: number, y: number, w: number, h: number, from: number, look: Look) => number;
export type Desk = SceneContext<WeddingFacts> & View & { wide: boolean; margin: number; inner: number; label: number; place: Place;
  /** A text that the scene shows by its own rule. */
  rule(key: string, light: (time: number) => number, rise?: (time: number) => number): void;
  /** Keeps an element for reading aloud, because the sheet draws it. */
  hide(element: HTMLElement | null): void;
  /** Seconds since the sheet was made, and a new drawing after something changed. */
  now(): number; redraw(): void };
/** Which paper each sheet is made of, for the strip of it that shows over the edge of the next one. */
const papers = new Map<string, Paper>();
/** The paper with its grain, one opaque tile for each color: a plain fill is all it costs in each frame. */
const tiles = new Map<Paper, HTMLCanvasElement>();
function grained(paper: Paper) {
  const grain = picture("grano"); if (!grain) return null;
  let tile = tiles.get(paper);
  if (!tile) { tile = document.createElement("canvas"); tile.width = grain.naturalWidth || grain.width; tile.height = grain.naturalHeight || grain.height; const c = tile.getContext("2d")!; c.fillStyle = PAPER[paper]; c.fillRect(0, 0, tile.width, tile.height); c.globalCompositeOperation = "multiply"; c.globalAlpha = paper === "marfil" ? 1 : 0.85; c.drawImage(grain, 0, 0); tiles.set(paper, tile); }
  return tile;
}
export type Sheet = {
  /** From this `u` on nothing else changes with the scroll, so it is not drawn again. */
  settled?: number;
  /** `u` is 0 when the sheet starts to come up and 1 when it covers the screen. Returns true to be drawn again right away. */
  draw(c: Ink, u: number, time: number, sun: number): boolean | void;
  reply?(reply: Reply, time: number): void;
  /** Runs when the sheet goes away. */
  leave?(): void;
};
export function sheet(paper: Paper, id: WeddingSceneId, build: (desk: Desk) => Sheet): Scene {
  const last = id === "rsvp"; papers.set(id, paper);
  return {
    screens: (facts) => 1 + holdOf(id, facts) + (last ? 0 : 1),
    mount(context) {
      const { stage, W, H, full, still, style, text } = context, section = stage.parentElement!, root = section.parentElement!, first = section === root.querySelector("[data-scene]"), wide = isWide({ W, H, full }), inner = Math.min(W * 0.84, 1080), margin = (W - inner) / 2;
      const started = performance.now();
      const spots: Array<{ node: HTMLElement; y: number; tall: number; from: number; look?: string; light?: (time: number) => number; rise?: (time: number) => number }> = [];
      const place: Place = (key, x, y, w, h, from, look) => { const node = text(key); if (!node) return 0; const tall = put(style, node, { x, y, w, h }, look); spots.push({ node, y, tall, from }); return tall; };
      const rule: Desk["rule"] = (key, light, rise) => { const node = text(key), spot = spots.find((one) => one.node === node); if (spot) Object.assign(spot, { light, rise }); else if (node) spots.push({ node, y: 0, tall: 0, from: 0, light, rise }); };
      let dirty = true;
      const { draw, reply, leave, settled = 1.4 } = build({ ...context, now: () => (still ? 60 : (performance.now() - started) / 1000), redraw: () => wake(), wide, margin, inner, label: clamp(W * 0.040, 15.5, 17.5), place, rule, hide: (element) => style(element, { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)" }) });
      for (const name of ["grano", `borde-${paper}`]) picture(name);
      // An answer taller than the screen is read by letting its sheet go on rising while it is held. Without motion, the sheet is as long as its text.
      const over = Math.max(0, ...spots.map(({ y, tall }) => y + tall - H * 0.965)), hold = holdOf(id, context.facts), slide = (u: number) => (still ? 0 : over * clamp((u - 1.03) / (hold - 0.10))), tall = full + over;
      section.toggleAttribute("data-long", over > 0);
      if (still && over) for (const node of [stage, section]) style(node, { height: `${tall}px` });
      const scale = Math.min(3, Math.max(1, devicePixelRatio || 1), Math.sqrt(5.4e6 / (W * tall))), dim = 1 / 2.4, seen = still ? tall : full, before = section.previousElementSibling as HTMLElement | null;
      const sheetOf = (k: number, front: boolean, high: number) => { const canvas = document.createElement("canvas"); canvas.width = Math.round(W * k); canvas.height = Math.round(high * k); canvas.style.cssText = `position:absolute;left:0;top:0;width:100%;height:${high}px;pointer-events:none;${front ? "z-index:5;mix-blend-mode:multiply" : ""}`; const c = context.add(canvas, front).getContext("2d")!; c.scale(k, k); scales.set(c, k); return c; };
      const c = sheetOf(scale, false, tall), shade = sheetOf(dim, true, seen);
      let tile: CanvasPattern | null = null, seenAt = -1, painted = 0, lastU = -1, gave = 0, stripAt = -1, drawnAt = -1e9, again = false, late = false;
      const wideEdge = 1800 * (EDGE / 90) * (wide ? 1.24 : 1), tallEdge = EDGE * (wide ? 1.24 : 1), shift = ([...root.children].indexOf(section) * 311) % Math.max(1, wideEdge - W);
      const edge = (to: Ink) => { const image = first ? null : picture(`borde-${paper}`); if (image) { if (wideEdge >= W + shift) to.drawImage(image, -shift, 0, wideEdge, tallEdge); else to.drawImage(image, 0, 0, W, tallEdge); } const top = first ? 0 : image ? tallEdge * 0.94 : tallEdge * 0.5; to.fillRect(0, top, W, tall - top + 2); return top; };
      const sections = [...root.querySelectorAll("[data-scene]")], index = sections.indexOf(section), count = sections.length;
      const paint = (now: number) => {
        const time = still ? 60 : (now - started) / 1000, box = section.getBoundingClientRect(), whole = root.getBoundingClientRect(), all = whole.height - full;
        const sun = still ? (index % 3) * 0.12 + 0.05 : clamp(-whole.top / Math.max(1, all)), top = still ? 0 : Math.max(box.top, Math.min(0, box.bottom - full)), u = still ? 9 : 1 - box.top / full, next = still || last ? seen : box.bottom - full, under = still ? 0 : clamp(1 - next / full), give = -full * 0.10 * under - slide(u), at = Math.min(u, still ? 9 : settled), covered = first ? 0 : still ? 1 : part(u, 0.90, 1);
        // What lies on the sheet is drawn only while it changes. Going up with its text is just moving it.
        if (give !== gave) { gave = give; c.canvas.style.transform = `translateY(${give.toFixed(1)}px)`; }
        const moved = again || covered !== stripAt || Math.abs(at - seenAt) > 0.0004;
        // On a phone that can't keep up, what grows on the sheet is drawn every other frame, and the scroll stays light.
        late = moved && !dirty && !still && pace > 34 && now - drawnAt < pace * 1.8;
        if (dirty || (moved && !late)) {
          drawnAt = now;
          c.clearRect(0, 0, W, tall); const from = first ? 0 : (picture(`borde-${paper}`) ? tallEdge * 0.94 : tallEdge * 0.5);
          // Over the torn edge shows the sheet of before, without what it had written.
          if (covered && before) { const g = c.createLinearGradient(0, 0, 0, from); g.addColorStop(0, "rgba(38,34,24,.10)"); g.addColorStop(1, "rgba(38,34,24,.42)"); c.globalAlpha = covered; c.fillStyle = PAPER[papers.get(before.dataset.scene ?? "") ?? paper]; c.fillRect(0, 0, W, from); c.fillStyle = g; c.fillRect(0, 0, W, from); c.globalAlpha = 1; }
          tile ??= grained(paper) ? c.createPattern(grained(paper)!, "repeat") : null; c.fillStyle = PAPER[paper]; edge(c);
          if (tile) { c.save(); c.scale(0.5, 0.5); c.fillStyle = tile; c.fillRect(0, from * 2, W * 2, (tall - from) * 2 + 4); c.restore(); }
          c.save(); c.beginPath(); c.rect(0, from - 1, W, tall); c.clip(); again = Boolean(draw(c, at, time, side(still ? sun : index / Math.max(1, count - 1)))) && !still; c.restore();
          seenAt = at; stripAt = covered; dirty = false;
        }
        for (const spot of spots) { const { node, y, from, light, rise } = spot, t = light ? light(time) : still ? 1 : part(u, from, from + 0.28), dy = give + (rise ? rise(time) : 14 * (1 - t)), visibility = t < 0.01 || y + dy + top > next ? "hidden" : "visible", look = `${t.toFixed(3)} ${dy.toFixed(1)} ${visibility}`; if (look === spot.look) continue; spot.look = look; style(node, { opacity: t.toFixed(3), transform: `translateY(${dy.toFixed(1)}px)`, visibility, pointerEvents: t > 0.6 ? "auto" : "none" }); }
        // The light goes over everything, the letters too, and stops at the edge of the paper.
        shade.globalCompositeOperation = "source-over"; shade.clearRect(0, 0, W, seen); shade.save(); shade.translate(0, give); shade.fillStyle = "#fff"; edge(shade); shade.restore();
        shade.globalCompositeOperation = "source-in"; const day = daylight({ W, H, full }, sun, still ? 7 : now / 1000); shade.imageSmoothingQuality = "high"; shade.drawImage(day, 0, -top, W, seen);
        if (!still && next < full && next > -60) { shade.globalCompositeOperation = "source-atop"; const near = clamp(under * 4) * (1 - 0.6 * part(under, 0.75, 1)), g = shade.createLinearGradient(0, next - 46, 0, next + 24); g.addColorStop(0, "rgba(38,34,24,0)"); g.addColorStop(0.7, `rgba(38,34,24,${0.13 * near})`); g.addColorStop(1, `rgba(38,34,24,${0.46 * near})`); shade.fillStyle = g; shade.fillRect(0, next - 46, W, 80); }
        painted = now;
      };
      function wake() { if (!c.canvas.isConnected) { waiting.delete(wake); leave?.(); return; } dirty = true; if (still) paint(0); }
      waiting.add(wake);
      const loop = (now: number) => {
        if (!c.canvas.isConnected) { waiting.delete(wake); leave?.(); return; }
        const { top, bottom } = section.getBoundingClientRect();
        if (top < full && bottom > 0 && !document.hidden) { const u = 1 - top / full; if (dirty || again || late || Math.abs(u - lastU) > 0.0004 || now - painted > 34) { lastU = u; paint(now); } }
        requestAnimationFrame(loop);
      };
      if (!still) requestAnimationFrame(loop);
      return {
        advance() { if (still) paint(0); else if (!painted) paint(performance.now()); },
        tick() { dirty = true; if (still) paint(0); },
        reply(answer) { reply?.(answer, still ? 60 : (performance.now() - started) / 1000); dirty = true; if (still) paint(0); },
      };
    },
  };
}
