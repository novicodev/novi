export type Ink = CanvasRenderingContext2D;
export type Point = [number, number];
export const TAU = Math.PI * 2, TITLE = '"Bodoni Moda"', BODY = "Jost";
export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
/** How far `t` is between two moments, starting and ending softly. */
export const part = (t: number, from: number, to: number) => ease((t - from) / (to - from));
export function random(seed: number) { let state = seed; return () => { state = (Math.imul(state ^ (state >>> 15), 2246822507) + 0x9e3779b9) | 0; return (state >>> 0) / 4294967296; }; }
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (from: string, to: string, t: number) => { const b = channels(to); return `#${channels(from).map((value, i) => Math.round(lerp(value, b[i], t)).toString(16).padStart(2, "0")).join("")}`; };
export function newCanvas(w: number, h: number) { const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.ceil(w)); canvas.height = Math.max(1, Math.ceil(h)); return canvas; }

/** The flower was rendered from a 3D model. Only the pictures that change what is seen were kept; the ones between them are crossed. */
const FRAMES = [14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 25, 27, 30, 34, 39], FOLDER = "/invitation-releases/dalia-coral/v1/flor/";
export const START = 14, FULL = 39;
const pictures = new Map<string, HTMLImageElement>(), waiting = new Set<() => void>();
const ready = (picture?: HTMLImageElement) => (picture?.naturalWidth ? picture : null);
let asked = false;
/** Asks once for every picture, the ones of the cover first, and tells the scenes each time one arrives. */
export function onPictures(redraw: () => void) {
  waiting.add(redraw);
  if (asked) return;
  asked = true;
  const load = (name: string) => new Promise<void>((done) => {
    const picture = new Image();
    pictures.set(name, picture);
    picture.onload = () => { for (const call of [...waiting]) call(); done(); };
    picture.onerror = () => { pictures.delete(name); done(); };
    picture.src = `${FOLDER}${name}.webp`;
  });
  const frame = (number: number) => load(String(number).padStart(2, "0"));
  void Promise.all([frame(START), ...[0, 1, 2, 3].map((i) => load(`p${i}`))]).then(() => Promise.all([39, 20, 17, 27].map(frame))).then(async () => { for (const number of FRAMES) if (!pictures.has(String(number).padStart(2, "0"))) await frame(number); });
}
export const offPictures = (redraw: () => void) => { waiting.delete(redraw); };
const frameAt = (index: number) => {
  for (let away = 0; away < FRAMES.length; away++) for (const i of [index - away, index + away]) { const found = FRAMES[i] === undefined ? null : ready(pictures.get(String(FRAMES[i]).padStart(2, "0"))); if (found) return found; }
  return null;
};
/** The flower at a moment between `START` and `FULL`. */
export function flower(c: Ink, x: number, y: number, size: number, moment: number, turn = 0) {
  let i = FRAMES.length - 1;
  while (i > 0 && FRAMES[i] > moment) i--;
  const next = FRAMES[i + 1], cross = next === undefined ? 0 : (moment - FRAMES[i]) / (next - FRAMES[i]), one = frameAt(i), other = cross > 0.02 ? frameAt(i + 1) : null;
  if (!one) return;
  c.save(); c.translate(x, y); c.rotate(turn); c.drawImage(one, -size / 2, -size / 2, size, size);
  if (other && other !== one) { c.globalAlpha *= cross; c.drawImage(other, -size / 2, -size / 2, size, size); }
  c.restore();
}
/** One of the four loose petals. Its tip looks up when `angle` is 0. `turn` flattens it, as when it spins in the air. */
export function petal(c: Ink, kind: number, x: number, y: number, size: number, angle: number, turn = 1, color = "") {
  const picture = color ? tinted(`p${kind % 4}`, color) : ready(pictures.get(`p${kind % 4}`));
  if (!picture) return;
  c.save(); c.translate(x, y); c.rotate(angle); c.scale(1, Math.abs(turn) < 0.08 ? 0.08 : turn); c.drawImage(picture, -size / 2, -size / 2, size, size); c.restore();
}
const tints = new Map<string, HTMLCanvasElement>();
/** The same picture in another color, with its light and its veins. */
function tinted(name: string, color: string) {
  const key = name + color, picture = ready(pictures.get(name));
  if (tints.has(key) || !picture) return tints.get(key) ?? null;
  const side = Math.min(picture.naturalWidth, 420), canvas = newCanvas(side, side), c = canvas.getContext("2d")!, light = channels(color).reduce((sum, value) => sum + value, 0) / 765;
  const wash = (mode: GlobalCompositeOperation, fill: string) => { c.globalCompositeOperation = mode; c.fillStyle = fill; c.fillRect(0, 0, side, side); };
  c.drawImage(picture, 0, 0, side, side);
  wash("saturation", "#808080"); wash("screen", light > 0.85 ? "#b4b4b4" : light < 0.25 ? "#5a5a5a" : "#8c8c8c"); wash("multiply", light < 0.25 ? mix(color, "#8a8aa0", 0.35) : light < 0.45 ? mix(color, "#ffffff", 0.14) : color);
  c.globalCompositeOperation = "destination-in"; c.drawImage(picture, 0, 0, side, side);
  tints.set(key, canvas);
  return canvas;
}
export function tintedFlower(c: Ink, x: number, y: number, size: number, color: string, turn = 0) {
  const picture = tinted("39", color);
  if (picture) { c.save(); c.translate(x, y); c.rotate(turn); c.drawImage(picture, -size / 2, -size / 2, size, size); c.restore(); }
}

export function envelope(c: Ink, x: number, y: number, w: number, angle: number, color: string, lining: string) {
  const h = w * 0.68, side = (fill: string, ...points: Point[]) => { c.fillStyle = fill; c.beginPath(); points.forEach((point) => c.lineTo(...point)); c.fill(); };
  c.save(); c.translate(x, y); c.rotate(angle); c.shadowColor = "rgba(86,12,34,.28)"; c.shadowBlur = w * 0.12; c.shadowOffsetY = w * 0.06; c.fillStyle = color; c.fillRect(-w / 2, -h / 2, w, h); c.shadowColor = "transparent";
  side("rgba(86,12,34,.06)", [-w / 2, h / 2], [0, -h * 0.02], [w / 2, h / 2]); side(lining, [-w / 2, -h / 2], [0, h * 0.12], [w / 2, -h / 2]); c.strokeStyle = "rgba(86,12,34,.16)"; c.lineWidth = 1; c.stroke(); c.restore();
}

const widths = new Map<string, number>();
let ruler: Ink | null = null;
export const fontOf = (size: number, family = TITLE) => (family === TITLE ? `italic 500 ${size}px ${TITLE}, serif` : `400 ${size}px ${BODY}, sans-serif`);
export function widthOf(text: string, size: number, family = TITLE) {
  const key = `${family}|${text}`;
  if (!widths.has(key)) { ruler ??= newCanvas(1, 1).getContext("2d")!; ruler.font = fontOf(100, family); widths.set(key, ruler.measureText(text).width); }
  return (widths.get(key)! * size) / 100;
}
/** One line of words, as large as it fits. Returns its size. */
export function write(c: Ink, text: string, x: number, y: number, size: number, color: string, { family = TITLE, width = Infinity, align = "center" }: { family?: string; width?: number; align?: CanvasTextAlign } = {}) {
  const fitted = Math.min(size, width / widthOf(text, 1, family));
  c.textAlign = align; c.textBaseline = "alphabetic"; c.fillStyle = color; c.font = fontOf(fitted, family); c.fillText(text, x, y);
  return fitted;
}
