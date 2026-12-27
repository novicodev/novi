import { clamp, density, isPale, lead, newCanvas, random, restartGrain, rgb, toHex, trace, within, type Ink, type Shape } from "./material";

type Matrix = [number, number, number, number, number, number];
let mask: HTMLCanvasElement | null = null;

/**
 * A stained window. It is painted once, fully lit, and kept with its unlit copy
 * and its glow; the scroll only decides how far the light has come in.
 */
export class Window {
  private lit: HTMLCanvasElement | null = null;
  private dark!: HTMLCanvasElement;
  private glow!: HTMLCanvasElement;
  constructor(readonly w: number, readonly h: number, private readonly paint: (c: Ink) => void, readonly x = 0, readonly y = 0, private readonly shade = 0.8) {}

  prepare() {
    if (this.lit) return;
    const { w, h } = this, scale = density();
    restartGrain();
    this.lit = newCanvas(w * scale, h * scale);
    const c = this.lit.getContext("2d")!;
    c.scale(scale, scale); this.paint(c);
    this.dark = newCanvas(this.lit.width, this.lit.height);
    const d = this.dark.getContext("2d")!;
    d.drawImage(this.lit, 0, 0); d.globalCompositeOperation = "source-atop"; d.fillStyle = "#0d1230"; d.globalAlpha = this.shade; d.fillRect(0, 0, this.dark.width, this.dark.height);
    // Reduced twice, it becomes the blurred light the window throws.
    const small = newCanvas(w / 9, h / 9);
    small.getContext("2d")!.drawImage(this.lit, 0, 0, small.width, small.height);
    this.glow = newCanvas(w / 12, h / 12);
    this.glow.getContext("2d")!.drawImage(small, 0, 0, this.glow.width, this.glow.height);
  }
  /** `light` from 0 to 1, coming in at (`fromX`, `fromY`) of the window. */
  draw(c: Ink, light: number, fromX = 0.5, fromY = 0.5, shine = 0.3) {
    this.prepare();
    const lit = this.lit!, { w, h } = this, scale = lit.width / w, sx = fromX * w, sy = fromY * h;
    c.save(); c.translate(this.x, this.y);
    if (light < 1) c.drawImage(this.dark, 0, 0, w, h);
    if (light > 0) {
      if (light < 1) {
        const reach = Math.hypot(Math.max(sx, w - sx), Math.max(sy, h - sy)) * 1.45 * scale;
        mask ??= newCanvas(1, 1);
        mask.width = lit.width; mask.height = lit.height;
        const m = mask.getContext("2d")!, front = m.createRadialGradient(sx * scale, sy * scale, 0, sx * scale, sy * scale, reach * Math.max(0.02, light));
        m.drawImage(lit, 0, 0); m.globalCompositeOperation = "destination-in";
        front.addColorStop(0, "#000"); front.addColorStop(0.62, "rgba(0,0,0,.92)"); front.addColorStop(1, "rgba(0,0,0,0)");
        m.fillStyle = front; m.fillRect(0, 0, mask.width, mask.height);
        c.drawImage(mask, 0, 0, w, h);
      } else c.drawImage(lit, 0, 0, w, h);
      c.globalCompositeOperation = "lighter"; c.globalAlpha = shine * clamp(light); c.drawImage(this.glow, 0, 0, w, h);
    }
    c.restore();
  }
  /** One piece, on or off, over what is already drawn. */
  piece(c: Ink, shape: Shape, on: boolean) {
    this.prepare();
    c.save(); c.translate(this.x, this.y); within(c, shape, () => c.drawImage(on ? this.lit! : this.dark, 0, 0, this.w, this.h)); c.restore();
  }
  /** The same light, fallen on the wall or the floor. */
  cast(c: Ink, alpha: number, matrix: Matrix, mode: GlobalCompositeOperation = "source-over") {
    this.prepare();
    c.save(); c.globalCompositeOperation = mode; c.globalAlpha = alpha; c.transform(...matrix); c.imageSmoothingQuality = "high"; c.drawImage(this.glow, 0, 0, this.w, this.h); c.restore();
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
