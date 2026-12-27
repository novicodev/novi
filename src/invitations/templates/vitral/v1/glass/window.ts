import { density, isPale, lead, newCanvas, random, restartGrain, rgb, toHex, trace, type Ink, type Shape } from "./material";

type Matrix = [number, number, number, number, number, number];
const NIGHT = (alpha: number) => `rgba(13,18,48,${alpha})`;
let mask: HTMLCanvasElement | null = null;
const copyOf = (source: HTMLCanvasElement, width = source.width, height = source.height) => { const copy = newCanvas(width, height), c = copy.getContext("2d")!; c.drawImage(source, 0, 0, copy.width, copy.height); return { copy, c }; };

type Options = { x?: number; y?: number; /** How dark it is without light. */ shade?: number; /** How much it glows. */ shine?: number; /** The glass it covers. Without it, a window with holes is masked, which costs more. */ outline?: Shape };
/**
 * A stained window, painted once and fully lit; the scroll only decides how far
 * the light has come in. One that does not move is `hang` on the wall, and each
 * frame only draws the shadow that is left on it.
 */
export class Window {
  readonly x: number; readonly y: number;
  private lit: HTMLCanvasElement | null = null;
  private dark: HTMLCanvasElement | null = null;
  private glow!: HTMLCanvasElement;
  constructor(readonly w: number, readonly h: number, private readonly paint: (c: Ink) => void, private readonly options: Options = {}) { this.x = options.x ?? 0; this.y = options.y ?? 0; }

  prepare() {
    if (this.lit) return this.lit;
    const { w, h, options: { shine = 0.22 } } = this, scale = density(), base = newCanvas(w * scale, h * scale), b = base.getContext("2d")!;
    restartGrain();
    b.scale(scale, scale); this.paint(b);
    // Reduced twice, it becomes the blurred light.
    const tiny = copyOf(copyOf(base, w / 9, h / 9).copy, w / 12, h / 12).copy;
    this.glow = newCanvas(w / 3, h / 3);
    const g = this.glow.getContext("2d")!;
    g.imageSmoothingQuality = "high"; g.drawImage(tiny, 0, 0, this.glow.width, this.glow.height);
    const { copy, c } = copyOf(base);
    c.globalCompositeOperation = "lighter"; c.globalAlpha = shine; c.drawImage(this.glow, 0, 0, copy.width, copy.height);
    c.globalCompositeOperation = "destination-in"; c.globalAlpha = 1; c.drawImage(base, 0, 0);
    base.width = base.height = 0;
    return (this.lit = copy);
  }
  /** Leaves it lit on a canvas that is not drawn again. */
  hang(c: Ink) {
    const lit = this.prepare();
    c.drawImage(lit, this.x, this.y, this.w, this.h);
    lit.width = lit.height = 0; this.lit = null;
  }
  private reach(light: number, sx: number, sy: number) { return Math.hypot(Math.max(sx, this.w - sx), Math.max(sy, this.h - sy)) * 1.45 * Math.max(0.02, light); }
  /** The part the light has not reached. `light` goes from 0 to 1 and comes in at (`fromX`, `fromY`) of the window. */
  dim(c: Ink, light: number, fromX = 0.5, fromY = 0.5) {
    const { w, h, options: { shade = 0.8, outline } } = this, sx = fromX * w, sy = fromY * h;
    if (light >= 1 || !outline) return;
    c.save(); c.translate(this.x, this.y);
    const front = c.createRadialGradient(sx, sy, 0, sx, sy, this.reach(light, sx, sy));
    front.addColorStop(0, NIGHT(light > 0 ? 0 : shade)); front.addColorStop(0.62, NIGHT(light > 0 ? shade * 0.08 : shade)); front.addColorStop(1, NIGHT(shade));
    c.fillStyle = front; trace(c, outline); c.fill(); c.restore();
  }
  /** One that moves is drawn whole each time. */
  draw(c: Ink, light: number, fromX = 0.5, fromY = 0.5) {
    const lit = this.prepare(), { w, h, options: { shade = 0.8, outline } } = this, sx = fromX * w, sy = fromY * h;
    if (light >= 1 || outline) c.drawImage(lit, this.x, this.y, w, h);
    if (outline) { this.dim(c, light, fromX, fromY); return; }
    c.save(); c.translate(this.x, this.y);
    if (light < 1) {
      if (!this.dark) { const { copy, c: d } = copyOf(lit); d.globalCompositeOperation = "source-atop"; d.fillStyle = NIGHT(shade); d.fillRect(0, 0, copy.width, copy.height); this.dark = copy; }
      c.drawImage(this.dark, 0, 0, w, h);
      if (light > 0) {
        mask ??= newCanvas(1, 1);
        if (mask.width !== lit.width || mask.height !== lit.height) { mask.width = lit.width; mask.height = lit.height; }
        const m = mask.getContext("2d")!, scale = lit.width / w, front = m.createRadialGradient(sx * scale, sy * scale, 0, sx * scale, sy * scale, this.reach(light, sx, sy) * scale);
        front.addColorStop(0, "#000"); front.addColorStop(0.62, "rgba(0,0,0,.92)"); front.addColorStop(1, "rgba(0,0,0,0)");
        m.globalCompositeOperation = "copy"; m.drawImage(lit, 0, 0); m.globalCompositeOperation = "destination-in"; m.fillStyle = front; m.fillRect(0, 0, mask.width, mask.height);
        c.drawImage(mask, 0, 0, w, h);
      }
    }
    c.restore();
  }
  /** Turns off some of its pieces, over what is already drawn. */
  turnOff(c: Ink, pieces: Shape[]) {
    if (!pieces.length) return;
    c.save(); c.translate(this.x, this.y); c.fillStyle = NIGHT(this.options.shade ?? 0.8); c.beginPath();
    for (const piece of pieces) { piece.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }
    c.fill(); c.restore();
  }
  /** The same light, fallen on the wall or the floor. */
  cast(c: Ink, alpha: number, matrix: Matrix, mode: GlobalCompositeOperation = "source-over") {
    if (!this.glow) this.prepare();
    c.save(); c.globalCompositeOperation = mode; c.globalAlpha = alpha; c.transform(...matrix); c.drawImage(this.glow, 0, 0, this.w, this.h); c.restore();
  }
}

/** Uneven plaster, painted small because it has no edges. */
export function wall(c: Ink, w: number, h: number, color: string) {
  const small = newCanvas(w / 4, h / 4), s = small.getContext("2d")!, pale = isPale(color), next = random(5);
  s.scale(0.25, 0.25); s.fillStyle = color; s.fillRect(0, 0, w + 4, h + 4);
  for (let i = 0; i < 90; i++) {
    const x = next() * w, y = next() * h, r = 30 + next() * 150, spot = s.createRadialGradient(x, y, 0, x, y, r);
    spot.addColorStop(0, next() > 0.5 ? `rgba(255,250,235,${pale ? 0.06 : 0.05})` : `rgba(${pale ? "120,70,60,.06" : "0,0,10,.05"})`); spot.addColorStop(1, "rgba(0,0,0,0)");
    s.fillStyle = spot; s.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  c.imageSmoothingQuality = "high"; c.drawImage(small, 0, 0, w, h);
}
/** The hole in the wall and the thick lead around a window. */
export function frame(c: Ink, shape: Shape, w: number, pale: boolean) {
  c.save(); c.shadowColor = pale ? "rgba(70,30,30,.45)" : "rgba(0,0,0,.7)"; c.shadowBlur = w * 3; c.shadowOffsetY = w * 0.8; c.lineJoin = "round"; c.strokeStyle = pale ? "#f7ead9" : "#2c2438"; c.lineWidth = w * 3; trace(c, shape); c.stroke(); c.restore();
  c.strokeStyle = pale ? "rgba(110,60,50,.35)" : "rgba(0,0,0,.5)"; c.lineWidth = w * 1.5; trace(c, shape); c.stroke();
  lead(c, shape, w);
}

/** Three colors of the client's photograph, so the glass around it matches. A photo of another domain cannot be read. */
export function photoColors(photo: HTMLImageElement | null) {
  const fallback = ["#1d4b57", "#3c8c78", "#f0b45a"], size = 24;
  if (!photo?.naturalWidth) return fallback;
  try {
    const c = newCanvas(size, size).getContext("2d")!, hues = Array.from({ length: 12 }, () => ({ sum: [0, 0, 0], weight: 0 }));
    c.drawImage(photo, 0, 0, size, size);
    const { data } = c.getImageData(0, 0, size, size);
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]], max = Math.max(r, g, b), range = max - Math.min(r, g, b);
      if (max < 28) continue;
      const hue = !range ? 0 : max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4, weight = (range / max) ** 2 * (max / 255) + 0.02, bin = hues[Math.floor(hue * 2) % 12];
      [r, g, b].forEach((value, k) => { bin.sum[k] += value * weight; });
      bin.weight += weight;
    }
    const found = hues.filter(({ weight }) => weight > 0.3).sort((a, b) => b.weight - a.weight).slice(0, 3).map(({ sum, weight }) => {
      const color = sum.map((value) => value / weight), low = Math.min(...color) * 0.35, gain = (190 / Math.max(...color)) * 1.1;
      return toHex(color.map((value) => (value - low) * gain));
    });
    return found.length ? [0, 1, 2].map((i) => found[i] ?? found[0]) : fallback;
  } catch { return fallback; }
}
/** Black glass needs less light, or it turns gray. */
export const isDark = (color: string) => rgb(color).every((value) => value < 70);
