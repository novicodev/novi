import { along, clamp, lerp, part } from "./medidas";

/**
 * The world: one night in a garden by a lake. A light comes down from the sky
 * and whatever it lights changes. Lengths are meters: `x` across, `z` up,
 * both on the plane where the pumpkin and the girl are.
 */
export type Ink = CanvasRenderingContext2D;
export type View = { W: number; H: number; full: number };
const NEAR = ["lejos", "huerta", "cielo", "matas", "carroza-nitida", "carroza", "vestido", "vestido-nitido"] as const;
/** What comes after the date: asked for later, in the order in which it is seen. */
const AFTER = ["cas-atras", "torre", "cas-frente", "orilla", "ruedas", "farol", "capilla", "puerta", "liso", "marco", "arco", "baile", "parejas", "ventana", "regalos", "sobre", "escalera"] as const;
type Name = (typeof NEAR)[number] | (typeof AFTER)[number];
type Picture = CanvasImageSource & { width: number; height: number };
const HERE = "/invitation-releases/zapatilla-de-cristal/v1/";
export const pictures: Partial<Record<Name, Picture>> = {}, waiting = new Set<() => void>();
/** On a phone held upright only the middle of these is ever seen: it gets that part alone, `name-c`, which weighs half. As shares of the width. */
const CUT: Partial<Record<Name, readonly [number, number]>> = { lejos: [0.18, 0.8], cielo: [0.18, 0.8], huerta: [0.1, 0.8], puerta: [0.31, 0.69], escalera: [0.25, 0.75] };
const cuts: typeof CUT = {};
let asked: "middle" | "whole" | null = null;
async function fetchArt(name: Name) {
  const image = new Image(), cut = asked === "middle" ? CUT[name] : undefined, from = async (file: string) => { image.src = HERE + file; await image.decode(); return true; };
  // An old browser without AVIF gets the whole picture in WebP.
  const middle = cut && await from(`${name}-c.avif`).catch(() => false), found = middle || await from(`${name}.avif`).catch(() => from(`${name}.webp`)).catch(() => false);
  if (!found || (middle && pictures[name] && !cuts[name])) return;
  pictures[name] = image; cuts[name] = middle ? cut : undefined;
  waiting.forEach((run) => run());
}
/** Asks once for the art, three pieces at a time and in the order in which it is seen; `ready` runs as each one arrives. */
export function open(ready: () => void, { W, full }: View) {
  waiting.add(ready);
  const phone = W <= full * 0.6;
  if (!asked || (asked === "middle" && !phone)) {
    const names = asked ? Object.keys(CUT) as Name[] : [...NEAR, ...AFTER];
    asked = phone ? "middle" : "whole";
    const next = async () => { for (let name; (name = names.shift());) await fetchArt(name); };
    void next(); void next(); void next();
  }
  return () => { waiting.delete(ready); };
}
/** Draws a picture where the whole of it would be, although only its middle has come. */
export function lay(c: Ink, name: Name, x: number, y: number, w: number, h: number) { const found = pictures[name], [a, b] = cuts[name] ?? [0, 1]; if (found) c.drawImage(found, x + w * a, y, w * (b - a), h); }
/** Always the same numbers for the same seed. */
export const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const TAU = Math.PI * 2;

/* ---------- the camera ---------- */
export type Camera = { x: number; z: number; m: number };
export const isWide = ({ W, full }: View) => W > full * 0.8;
const PUMPKIN = -1.9, GIRL = 1.35;
/** What happens and when, in screens of scroll. */
export const STEPS = { change: [0.35, 1.5], dress: [2.2, 3.2], find: [3.22, 3.72] } as const, ARRIVAL = 4.5;
export function cameraAt(view: View, u: number): Camera {
  const wide = isWide(view), tall = along(wide ? [[0, 5.4], [1.5, 5], [2.15, 4.1], [3.4, 3.8]] : [[0, 5.9], [1.5, 5.15], [2.15, 4.1], [3.4, 3.8]], u), m = view.full / tall;
  const edge = Math.max(0, 5.1 - view.W / 2 / m), x = along(wide ? [[0, -0.35], [1.5, -0.9], [2.15, 0.9], [3.4, 1.1]] : [[0, PUMPKIN], [1.5, PUMPKIN], [2.15, GIRL], [3.4, GIRL]], u);
  return { x: clamp(x, -edge, edge), z: along(wide ? [[0, -0.66], [2.15, -0.55]] : [[0, -0.76], [1.5, -0.8], [2.15, -0.55]], u) + tall / 2, m };
}
/** The night with the camera looking up, for what is written among the stars. */
export function skyward(view: View, k: number): Camera { const from = cameraAt(view, 3.4); return { x: lerp(from.x, isWide(view) ? 0.4 : 0.55, k), z: lerp(from.z, isWide(view) ? 4.75 : 5.05, k), m: lerp(from.m, view.full / (isWide(view) ? 5.4 : 5.9), k) }; }
export const place = (view: View, camera: Camera, x: number, z: number): [number, number] => [view.W / 2 + (x - camera.x) * camera.m, view.full / 2 - (z - camera.z) * camera.m];

/* ---------- small pieces, drawn once ---------- */
function once(w: number, h: number, draw: (c: Ink) => void) { let made: HTMLCanvasElement | null = null; return () => { if (!made) { made = document.createElement("canvas"); made.width = w; made.height = h; draw(made.getContext("2d")!); } return made; }; }
const mote = once(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,250,232,1)"); g.addColorStop(0.12, "rgba(255,232,168,.9)"); g.addColorStop(0.36, "rgba(255,196,96,.26)"); g.addColorStop(1, "rgba(255,170,70,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
});
export const star = once(96, 96, (c) => {
  c.translate(48, 48);
  for (const [turn, long] of [[0, 46], [Math.PI / 2, 46], [Math.PI / 4, 20], [-Math.PI / 4, 20]]) { c.save(); c.rotate(turn); const g = c.createLinearGradient(-long, 0, long, 0); g.addColorStop(0, "rgba(255,226,160,0)"); g.addColorStop(0.5, "rgba(255,248,226,.95)"); g.addColorStop(1, "rgba(255,226,160,0)"); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, long, 1.7, 0, 0, TAU); c.fill(); c.restore(); }
});
export const moon = once(1040, 1040, (c) => {
  c.scale(2, 2);
  const g = c.createRadialGradient(220, 210, 40, 260, 260, 256); g.addColorStop(0, "#fffbe9"); g.addColorStop(0.62, "#ffeec2"); g.addColorStop(1, "#f6cf96"); c.fillStyle = g; c.beginPath(); c.arc(260, 260, 256, 0, TAU); c.fill(); c.clip();
  const roll = random(21);
  for (let i = 0; i < 46; i++) { const a = roll() * TAU, r = Math.sqrt(roll()) * 225, s = 16 + roll() * roll() * 90, x = 260 + Math.cos(a) * r, y = 260 + Math.sin(a) * r, q = c.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(196,150,122,${(0.1 + roll() * 0.13).toFixed(3)})`); q.addColorStop(0.7, "rgba(196,150,122,.07)"); q.addColorStop(1, "rgba(196,150,122,0)"); c.fillStyle = q; c.fillRect(x - s, y - s, 2 * s, 2 * s); }
});
export function glow(c: Ink, x: number, y: number, r: number, color: string, alpha: number) {
  if (alpha <= 0.004) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${color},${alpha.toFixed(3)})`); g.addColorStop(0.4, `rgba(${color},${(alpha * 0.4).toFixed(3)})`); g.addColorStop(1, `rgba(${color},0)`);
  c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore();
}
export const spark = (c: Ink, x: number, y: number, r: number, light: number, crossed = false) => { if (light > 0.02) { c.globalAlpha = Math.min(1, light); c.drawImage(crossed ? star() : mote(), x - r, y - r, 2 * r, 2 * r); } };

/* ---------- the night ---------- */
const roll = random(5), STARS = Array.from({ length: 190 }, () => ({ x: roll(), y: roll(), r: 1.1 + roll() ** 3 * 3.4, w: 0.5 + roll() * 2.2, p: roll() * TAU })), FLIES = Array.from({ length: 34 }, () => ({ x: roll() * 10 - 5, z: 0.05 + roll() ** 1.6 * 2.2, p: roll() * TAU, w: 0.3 + roll() * 0.5 }));
/** A far drawing; if the screen is wider, it goes on in a mirror at each side. */
export function spread(c: Ink, name: Name, x: number, y: number, w: number, h: number, W: number) { lay(c, name, x, y, w, h); for (const left of [x - w, x + w]) if (!cuts[name] && left < W && left + w > 0) { c.save(); c.translate(left + w, y); c.scale(-1, 1); lay(c, name, left < x ? -1 : 0, 0, w + 1, h); c.restore(); } }
export function sky(c: Ink, view: View, camera: Camera, time: number, rise: number, far = distant(view, camera), hills = 1, near = far, haze = 1) {
  const { W, full } = view, horizon = near.y(1.45), g = c.createLinearGradient(0, horizon - full * 1.05, 0, horizon);
  g.addColorStop(0, "#0d0e33"); g.addColorStop(0.42, "#1e1e5a"); g.addColorStop(0.74, "#4a3a86"); g.addColorStop(0.92, "#96639d"); g.addColorStop(1, "#d28f9f"); c.fillStyle = g; c.fillRect(0, 0, W, full);
  c.save(); c.globalCompositeOperation = "lighter";
  const wide = Math.max(W, full * 0.9);
  for (const { x, y, r, w, p } of STARS) { const X = (((x * wide - camera.x * camera.m * 0.12) % wide) + wide) % wide - (wide - W) / 2, Y = horizon - full * 0.2 - y * full * 1.25; if (X > -9 && X < W + 9 && Y > -9 && Y < horizon) spark(c, X, Y, r * 1.7, (0.45 + 0.4 * Math.sin(time * w + p)) * clamp((horizon - Y) / full * 3 - 0.3)); }
  c.restore();
  const size = 1.12 * far.m, [X, Y] = [far.x(-1.66), far.y(lerp(2.1, 2.4, rise))];
  glow(c, X, Y, size * 2.9, "255,196,150", 0.4); c.drawImage(moon(), X - size, Y - size, 2 * size, 2 * size); glow(c, X, Y, size * 1.7, "255,214,160", 0.16);
  const drift = 0.12 * Math.sin(time * 0.02);
  if (haze > 0) { c.save(); c.globalAlpha = haze; spread(c, "cielo", far.x(-8.9 + drift), far.y(6.35), 14 * far.m, 5.2 * far.m, W); c.restore(); }
  if (hills <= 0) return;
  c.save(); c.globalAlpha = hills; spread(c, "lejos", near.x(-8.9), near.y(4.05), 14 * near.m, 4.15 * near.m, W); c.restore();
  if (hills >= 1) { lamps(c, near, time); water(c, view, near, time); }
}
/** The hills, the castle and the moon: so far that they hardly move with the camera, nor grow when it comes closer. */
export function distant(view: View, camera: Camera, centred?: number) {
  const wide = isWide(view), base = wide ? -0.35 : PUMPKIN, m = view.full / (wide ? 6.75 : 6.86), line = place(view, camera, 0, 1.45)[1], centre = centred ?? view.W / 2 - (camera.x - base) * (wide ? 0.26 : 0.17) * m + (wide ? 0.1 : 0) * m;
  return { m, x: (x: number) => centre + (x + 1.72) * m, y: (z: number) => line - (z - 1.45) * m };
}
/** Some windows of the castle breathe. */
const LAMPS = [[-1.97, 2.9, 0.3], [-1.67, 2.19, 0.26], [-1.72, 2.37, 0.2], [-1.59, 2.26, 0.2], [-2.06, 2.48, 0.18], [-1.97, 2.43, 0.18], [-1.38, 2.26, 0.17], [-1.22, 2.25, 0.17], [-2.2, 2.5, 0.16], [-1.01, 2.23, 0.09], [-0.74, 2.07, 0.09], [-0.47, 1.89, 0.09]] as const;
function lamps(c: Ink, far: ReturnType<typeof distant>, time: number) { LAMPS.forEach(([x, z, r], i) => glow(c, far.x(x), far.y(z), r * far.m, "255,190,104", 0.26 + 0.12 * Math.sin(time * (0.8 + i * 0.23) + i * 2))); }
/** The moon on the lake: short strokes that come and go. */
const GLINTS = Array.from({ length: 90 }, () => ({ f: roll() ** 1.3, a: roll() + roll() + roll() - 1.5, w: 0.7 + roll() * 1.8, p: roll() * TAU }));
function water(c: Ink, view: View, far: ReturnType<typeof distant>, time: number) {
  const top = far.y(1.44); if (top > view.full) return;
  c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = "#ffe6b4";
  for (const { f, a, w, p } of GLINTS) { const light = Math.max(0, Math.sin(time * w + p)) ** 2; if (light < 0.04) continue; const long = (0.03 + 0.13 * f) * far.m * (0.6 + 0.4 * light); c.globalAlpha = light * (0.6 - 0.25 * f); c.beginPath(); c.ellipse(far.x(-1.68 + a * (0.2 + 0.5 * f)) + 3 * Math.sin(time * 0.7 + p), top + f * 1.1 * far.m, long, 0.7 + 1.7 * f, 0, 0, TAU); c.fill(); }
  c.restore();
}
export function garden(c: Ink, view: View, camera: Camera, time: number) {
  if (!pictures.huerta) return;
  const w = 10.24 * camera.m, h = 5.6 * camera.m, [x, y] = place(view, camera, -5.12, 4.75); spread(c, "huerta", x, y, w, h, view.W);
  const [, top] = place(view, camera, 0, 1.75), [, low] = place(view, camera, 0, 0.35), mist = c.createLinearGradient(0, top, 0, low); mist.addColorStop(0, "rgba(206,176,232,0)"); mist.addColorStop(0.55, `rgba(206,176,232,${(0.13 + 0.03 * Math.sin(time * 0.4)).toFixed(3)})`); mist.addColorStop(1, "rgba(150,150,220,0)"); c.fillStyle = mist; c.fillRect(0, top, view.W, low - top);
}
/** The grass that passes in front of the feet of everything. */
export function tufts(c: Ink, view: View, camera: Camera) { const [x, y] = place(view, camera, -5.12, 0.25); spread(c, "matas", x, y, 10.24 * camera.m, 0.55 * camera.m, view.W); }
export function flies(c: Ink, view: View, camera: Camera, time: number, front: boolean) {
  c.save(); c.globalCompositeOperation = "lighter";
  FLIES.forEach(({ x, z, p, w }, i) => { if (Boolean(i % 2) !== front) return; const [X, Y] = place(view, camera, x + 0.35 * Math.sin(time * w + p) + 0.12 * Math.sin(time * 1.3 + p * 3), z + 0.18 * Math.sin(time * w * 1.4 + p * 2)); spark(c, X, Y, camera.m * 0.055, 0.75 * Math.max(0, Math.sin(time * 0.9 + p * 5)) ** 1.5); });
  c.restore();
}
/** A drawing that changes, kept as pictures one after the other. Its first and last ones, where the eye rests, are also in `sharp`, larger. */
function change(c: Ink, view: View, camera: Camera, [name, sharp]: readonly [Name, Name], frames: number, columns: number, t: number, [x0, x1, z0, z1]: readonly number[]) {
  const sheet = pictures[name], fine = pictures[sharp], at = clamp(t) * (frames - 1), i = Math.min(frames - 1, Math.floor(at)), mix = part(at - i, 0.25, 0.75), [x, y] = place(view, camera, x0, z1), W = (x1 - x0) * camera.m, H = (z1 - z0) * camera.m;
  const stamp = (n: number, light: number) => {
    c.globalAlpha = light;
    if (fine && (n === 0 || n === frames - 1)) { c.drawImage(fine, n ? fine.width / 2 : 0, 0, fine.width / 2, fine.height, x, y, W, H); return; }
    if (!sheet) return;
    const w = sheet.width / columns, h = sheet.height / Math.ceil(frames / columns); c.drawImage(sheet, (n % columns) * w, Math.floor(n / columns) * h, w, h, x, y, W, H);
  };
  c.save(); stamp(i, 1); if (mix > 0.03 && i + 1 < frames) stamp(i + 1, mix); c.restore();
}
export function shade(c: Ink, view: View, camera: Camera, x: number, half: number, light: number) { const [X, Y] = place(view, camera, x, -0.02), r = half * camera.m; c.save(); c.translate(X, Y); c.scale(1, 0.2); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(8,8,30,${light})`); g.addColorStop(1, "rgba(8,8,30,0)"); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); }

/* ---------- the light that changes things ---------- */
/** Where the light is; `back` says that it passes behind. */
function lightAt(u: number): { x: number; z: number; back: boolean } {
  const [a, b] = STEPS.change, [d, e] = STEPS.dress;
  const around = (x: number, r: number, k: number, turns: number, z0: number, z1: number) => { const angle = -Math.PI / 2 - k * TAU * turns; return { x: x + r * Math.cos(angle), z: lerp(z0, z1, k) + 0.14 * r * Math.sin(angle), back: Math.sin(angle) > 0 }; };
  if (u < a) { const k = part(u, 0.02, a), to = around(PUMPKIN, 0.75, 0, 2.4, 0.1, 2.9); return { x: lerp(PUMPKIN + 0.5, to.x, k) + 0.7 * Math.sin(k * Math.PI), z: lerp(5.6, to.z, k), back: false }; }
  if (u < b) { const k = (u - a) / (b - a); return around(PUMPKIN, lerp(0.75, 1.42, clamp(k * 1.6)), k, 2.4, 0.1, 2.9); }
  if (u < d) { const k = part(u, b, d), from = around(PUMPKIN, 1.42, 1, 2.4, 0.1, 2.9), to = around(GIRL, 0.5, 0, 2.6, 0.02, 1.85); return { x: lerp(from.x, to.x, k), z: lerp(from.z, to.z, k) + 0.6 * Math.sin(k * Math.PI), back: false }; }
  const k = (u - d) / (e - d); return around(GIRL, lerp(0.5, 1.05, Math.sin(clamp(k) * Math.PI)), clamp(k), 2.6, 0.02, 1.85);
}
const DUST = Array.from({ length: 460 }, () => ({ lag: roll() ** 1.5, a: roll() * TAU, r: roll() ** 0.6, s: 0.5 + roll() ** 2 * 1.6, w: 2 + roll() * 5, p: roll() * TAU, fall: roll() }));
function dust(c: Ink, view: View, camera: Camera, u: number, time: number, back: boolean) {
  const power = part(u, 0.04, 0.2) * (1 - part(u, 3, 3.24));
  if (power <= 0) return;
  const head = lightAt(u), [hx, hy] = place(view, camera, head.x, head.z);
  c.save(); c.globalCompositeOperation = "lighter";
  for (const { lag, a, r, s, w, p, fall } of DUST) {
    const at = lightAt(Math.max(0, u - lag * 0.42));
    if (at.back !== back) continue;
    const wide = 0.03 + 0.24 * lag * r, [x, y] = place(view, camera, at.x + wide * Math.cos(a + time * 0.7), at.z + wide * Math.sin(a + time * 0.7) - 0.32 * lag * fall - 0.05 * lag * Math.sin(time + p));
    spark(c, x, y, camera.m * 0.036 * s * (1.25 - 0.6 * lag), power * (1 - lag) ** 0.8 * (0.55 + 0.45 * Math.sin(time * w + p)));
  }
  if (head.back === back) { spark(c, hx, hy, camera.m * 0.3, power); spark(c, hx, hy, camera.m * (0.34 + 0.05 * Math.sin(time * 6)), power * 0.9, true); }
  c.restore();
  if (head.back === back) glow(c, hx, hy, camera.m * 1.5, "255,190,96", 0.3 * power);
}
/** A light left on what has already changed. */
export function twinkles(c: Ink, view: View, camera: Camera, x: number, z: number, w: number, h: number, seed: number, time: number, light: number) {
  if (light <= 0) return;
  const dice = random(seed); c.save(); c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 26; i++) { const [X, Y] = place(view, camera, x + (dice() - 0.5) * w, z + (dice() - 0.5) * h), p = dice() * TAU, k = 0.8 + dice() * 1.6; spark(c, X, Y, camera.m * (0.05 + dice() * 0.08), light * Math.max(0, Math.sin(time * k + p)) ** 6, true); }
  c.restore();
}

/** The garden at the moment `u`, seen by `camera`. */
export function scene(c: Ink, view: View, u: number, time: number, camera = cameraAt(view, u)) {
  const t = clamp((u - STEPS.change[0]) / (STEPS.change[1] - STEPS.change[0])), d = clamp((u - STEPS.dress[0]) / (STEPS.dress[1] - STEPS.dress[0]));
  sky(c, view, camera, time, part(u, 0, 1.6)); garden(c, view, camera, time);
  figures(c, view, u, time, camera, t, d);
}
/** The pumpkin or carriage, and the girl, with the light around them. */
export function figures(c: Ink, view: View, u: number, time: number, camera: Camera, t = 1, d = 1) {
  const [px, py] = place(view, camera, PUMPKIN, 0.9), [gx, gy] = place(view, camera, GIRL, 0.7);
  glow(c, px, py, 2.6 * camera.m, "255,150,70", 0.26 * part(t, 0.4, 1)); glow(c, gx, gy, 2.1 * camera.m, "255,190,110", 0.24 * part(d, 0.2, 1));
  flies(c, view, camera, time, false); dust(c, view, camera, u, time, true);
  shade(c, view, camera, PUMPKIN, lerp(0.8, 1.5, part(t, 0.1, 0.7)), 0.6); change(c, view, camera, ["carroza", "carroza-nitida"], 22, 6, t, [-3.42, -0.38, -0.12, 2.98]);
  shade(c, view, camera, GIRL, lerp(0.42, 1.05, part(d, 0.1, 0.7)), 0.55); change(c, view, camera, ["vestido", "vestido-nitido"], 20, 5, d, [0.2, 2.5, -0.32, 1.9]);
  tufts(c, view, camera);
  twinkles(c, view, camera, PUMPKIN, 1.5, 2.2, 2.2, 3, time, part(t, 0.7, 1)); twinkles(c, view, camera, GIRL, 0.6, 1.5, 1.2, 9, time, part(d, 0.5, 1));
  dust(c, view, camera, u, time, false); flies(c, view, camera, time, true);
}

/* ---------- her ---------- */
const MW = 72, MH = 128;
let field: Float32Array | null = null;
/** When the light reaches each part of the screen: from the middle outwards, in spiral, with a broken edge. */
function reach() {
  if (field) return field;
  field = new Float32Array(MW * MH);
  const dice = random(77), waves = Array.from({ length: 14 }, (_, i) => ({ a: dice() * TAU, f: 2 + i * 1.7, p: dice() * TAU }));
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const X = x / MW - 0.5, Y = y / MH - 0.52, far = Math.hypot(X * 0.95, Y), turn = Math.atan2(Y, X) / TAU;
    let rough = 0; for (const { a, f, p } of waves) rough += Math.sin((X * Math.cos(a) + Y * 1.8 * Math.sin(a)) * f * 4 + p) / (1 + f * 0.28);
    field[y * MW + x] = far * 1.22 + 0.13 * Math.abs(((turn + far * 1.6) % 1 + 1) % 1 - 0.5) + rough * 0.028;
  }
  return field;
}
type Layer = { mask: HTMLCanvasElement; edge: HTMLCanvasElement; whole: HTMLCanvasElement };
let layer: Layer | null = null;
function portrait(c: Ink, view: View, photo: HTMLImageElement, focus: number, push: number) {
  const { W, full } = view, wide = isWide(view), box = wide ? { x: W * 0.42, w: W * 0.58 } : { x: 0, w: W }, k = Math.max(box.w / photo.naturalWidth, full / photo.naturalHeight) * lerp(1.1, 1, push), w = photo.naturalWidth * k, h = photo.naturalHeight * k;
  if (wide) { c.fillStyle = "#14133a"; c.fillRect(0, 0, W, full); }
  c.save(); c.beginPath(); c.rect(box.x, 0, box.w, full); c.clip(); c.drawImage(photo, box.x + (box.w - w) / 2, (full - h) * focus, w, h); c.restore();
  if (wide) { const g = c.createLinearGradient(box.x - 1, 0, box.x + box.w * 0.36, 0); g.addColorStop(0, "#14133a"); g.addColorStop(1, "rgba(20,19,58,0)"); c.fillStyle = g; c.fillRect(box.x - 1, 0, box.w * 0.36, full); }
  else { const g = c.createLinearGradient(0, full * 0.42, 0, full); g.addColorStop(0, "rgba(16,14,46,0)"); g.addColorStop(0.5, "rgba(16,14,46,.72)"); g.addColorStop(1, "rgba(16,14,46,.95)"); c.fillStyle = g; c.fillRect(0, full * 0.42, W, full * 0.58); }
}
/** `t` from 0, nothing of her yet, to 1, only her. Without a photograph the garden stays, with less light. */
export function her(c: Ink, view: View, photo: HTMLImageElement | null, focus: number, t: number, push: number, time: number, behind: () => void) {
  const { W, full } = view, has = Boolean(photo?.naturalWidth);
  if (!has || t < 1) behind();
  if (!has) { const g = c.createLinearGradient(0, full * 0.3, 0, full); g.addColorStop(0, "rgba(14,13,44,0)"); g.addColorStop(0.55, `rgba(14,13,44,${(0.6 * t).toFixed(3)})`); g.addColorStop(1, `rgba(14,13,44,${(0.92 * t).toFixed(3)})`); c.fillStyle = g; c.fillRect(0, 0, W, full); if (isWide(view)) { c.fillStyle = `rgba(14,13,44,${(0.42 * t).toFixed(3)})`; c.fillRect(0, 0, W, full); } return; }
  if (t >= 1) { portrait(c, view, photo!, focus, push); sprinkle(c, view, time); return; }
  if (t <= 0) return;
  bloom(c, view, t, time, (o) => portrait(o, view, photo!, focus, push));
}
/** Light opens a new picture over the one that was there, from the middle outwards. `paint` draws the new one. */
export function bloom(c: Ink, view: View, t: number, time: number, paint: (c: Ink) => void) {
  const { W, full } = view;
  if (t <= 0) return;
  if (t >= 1) { paint(c); return; }
  if (!layer) { const make = () => document.createElement("canvas"); layer = { mask: make(), edge: make(), whole: make() }; for (const node of [layer.mask, layer.edge]) { node.width = MW; node.height = MH; } }
  const { mask, edge, whole } = layer, far = reach(), m = mask.getContext("2d")!, e = edge.getContext("2d")!, inside = m.createImageData(MW, MH), ring = e.createImageData(MW, MH), front = t * 1.12 - 0.06;
  for (let i = 0; i < far.length; i++) { const d = front - far[i], band = Math.max(0, 1 - Math.abs(d - 0.012) / 0.05); inside.data[i * 4 + 3] = clamp(d / 0.035) * 255; ring.data[i * 4] = 255; ring.data[i * 4 + 1] = 206; ring.data[i * 4 + 2] = 128; ring.data[i * 4 + 3] = band * band * 255; }
  m.putImageData(inside, 0, 0); e.putImageData(ring, 0, 0);
  const size = Math.min(1.5, devicePixelRatio || 1); if (whole.width !== Math.round(W * size) || whole.height !== Math.round(full * size)) { whole.width = Math.round(W * size); whole.height = Math.round(full * size); }
  const o = whole.getContext("2d")!; o.setTransform(size, 0, 0, size, 0, 0); o.globalCompositeOperation = "source-over"; o.clearRect(0, 0, W, full); o.save(); paint(o); o.restore(); o.globalCompositeOperation = "destination-in"; o.imageSmoothingEnabled = true; o.drawImage(mask, 0, 0, W, full);
  c.drawImage(whole, 0, 0, W, full); c.save(); c.globalCompositeOperation = "lighter"; c.drawImage(edge, 0, 0, W, full); c.drawImage(edge, 0, 0, W, full);
  for (const { a, r, s, w, p, lag } of DUST.slice(0, 260)) { const q = (front + (lag - 0.35) * 0.16) / 1.22, X = W * (0.5 + (q * Math.cos(a)) / 0.95), Y = full * (0.52 + q * Math.sin(a) * (0.9 + 0.2 * r)); spark(c, X, Y, 9 * s * (W > 700 ? 1.6 : 1), (0.35 + 0.65 * Math.abs(Math.sin(time * w + p))) * Math.sin(clamp(t) * Math.PI) ** 0.4, s > 1.5); }
  c.restore();
}
export function sprinkle(c: Ink, view: View, time: number) { c.save(); c.globalCompositeOperation = "lighter"; for (const { a, r, s, w, p, lag } of DUST.slice(0, 40)) { const y = (((lag + a / TAU - time * 0.012 * (1 + r)) % 1) + 1) % 1; spark(c, view.W * ((p / TAU + 0.03 * Math.sin(time * 0.5 + p)) % 1), view.full * y, 5 * s, 0.5 * Math.max(0, Math.sin(time * w * 0.25 + p))); } c.restore(); }

/** From the pumpkin to her. */
export function arrival(c: Ink, view: View, u: number, time: number, photo: HTMLImageElement | null, focus: number) {
  const [a, b] = STEPS.find;
  her(c, view, photo, focus, clamp((u - a) / (b - a)), part(u, a, ARRIVAL), time, () => scene(c, view, Math.min(u, 3.45), time));
}

/* ---------- what is written with light ---------- */
export type Points = Array<{ x: number; y: number }>;
/** Points inside the strokes of a word, to put a grain of light on each. */
export function inside(word: string, font: string, x: number, baseline: number, count: number): Points {
  const size = Number(font.match(/([\d.]+)px/)![1]), k = 90 / size, node = document.createElement("canvas"), c = node.getContext("2d")!; node.width = Math.ceil(size * k * word.length * 0.95 + 40); node.height = 150;
  c.font = font.replace(/[\d.]+px/, "90px"); c.fillStyle = "#fff"; c.fillText(word, 10, 105);
  const { data } = c.getImageData(0, 0, node.width, node.height), found: Points = [], dice = random(4);
  for (let tries = 0; found.length < count && tries < count * 60; tries++) { const X = Math.floor(dice() * node.width), Y = Math.floor(dice() * node.height); if (data[(Y * node.width + X) * 4 + 3] > 130) found.push({ x: x + (X - 10) / k, y: baseline + (Y - 105) / k }); }
  return found;
}
/** The dust gathers on the points. `t` from 0, loose, to 1, in place. */
export function gather(c: Ink, view: View, points: Points, t: number, time: number, size: number) {
  const dice = random(12); c.save(); c.globalCompositeOperation = "lighter";
  for (const { x, y } of points) { const late = dice() * 0.45, a = dice() * TAU, far = (0.25 + dice()) * view.full * 0.55, w = 1.5 + dice() * 4, k = part(t, late, late + 0.55), turn = a + (1 - k) * 2.6, r = (1 - k) * far; spark(c, x + r * Math.cos(turn), y + r * Math.sin(turn) - (1 - k) * 60, size * (0.7 + dice() * 0.8) * (1 + (1 - k) * 0.8), clamp(t * 6) * (0.4 + 0.5 * Math.abs(Math.sin(time * w + a))) * lerp(1, 0.62, k)); }
  c.restore();
}
/** The point of light that writes a name; `t` along its width. */
export function brush(c: Ink, box: { x: number; y: number; w: number; h: number }, t: number, time: number) {
  if (t <= 0 || t > 1.4) return;
  const dice = random(8), size = Math.min(46, box.h * 0.4), at = (k: number) => [box.x + box.w * k, box.y + box.h * (0.5 + 0.2 * Math.sin(k * 15))];
  c.save(); c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 90; i++) { const lag = dice() * 0.4, k = t - lag, fall = dice(), a = dice() * TAU; if (k < 0 || k > 1) continue; const [x, y] = at(k); spark(c, x + 9 * Math.cos(a), y + 9 * Math.sin(a) + lag * 210 * fall, 3 + dice() * 6, (1 - lag / 0.4) * (0.5 + 0.5 * Math.sin(time * 9 + a))); }
  if (t < 1) { const [x, y] = at(t); spark(c, x, y, size * 1.1, 1); spark(c, x, y, size, 1, true); }
  c.restore();
}
