import { clamp, contextOf, createCanvas, random, TAU, type Context } from "./thread";

/** `face` is for the gallery, where a wide patch must not cut the head of a portrait. */
type Focus = "center" | "top" | "bottom" | "face";

let lastEdge: HTMLCanvasElement | null = null;
/** Brush-painted emulsion: the print ends where the brush stopped, not in a straight line. The last one is kept, because the photos of a gallery share their size. */
function brushedEdge(width: number, height: number) {
  const w = Math.round(width), h = Math.round(height);
  if (lastEdge?.width === w && lastEdge.height === h) return lastEdge;
  const canvas = createCanvas(w, h), c = contextOf(canvas), r = random(23), u = w / 366;
  c.fillStyle = "#000";
  c.fillRect(15 * u, 12 * u, w - 30 * u, h - 24 * u);
  for (const side of [0, 1]) for (let y = 10 * u; y < h - 12 * u;) {
    const stroke = (10 + r() * 16) * u, reach = r() * 11 * u;
    for (let hair = 0; hair < stroke && y + hair < h - 13 * u; hair += 0.9 * u) {
      const tip = reach + r() * r() * 9 * u - 3 * u, long = 34 * u + tip;
      c.globalAlpha = 0.55 + r() * 0.45;
      c.fillRect(side ? w - 15 * u - 34 * u : 15 * u - tip, y + hair, long, (0.7 + r() * 0.7) * u);
    }
    y += stroke;
  }
  for (const side of [0, 1]) for (let x = 13 * u; x < w - 13 * u; x += 1.1 * u) {
    const tip = (Math.sin(x / (31 * u) + side * 2) * 3 + r() * 3.4) * u;
    c.globalAlpha = 0.6 + r() * 0.4;
    c.fillRect(x, side ? h - 14 * u : 12 * u - tip, 1.3 * u, 2 * u + tip);
  }
  lastEdge = canvas;
  return canvas;
}

/**
 * Prints the client's photograph in blue. It never reads its pixels, so signed
 * and public media work the same whatever their origin.
 */
export function printPhoto(c: Context, photo: HTMLImageElement, x: number, y: number, w: number, h: number, scale: number, focus: Focus) {
  const W = w * scale, H = h * scale, sheet = createCanvas(W, H), s = contextOf(sheet);
  const zoom = Math.max(W / photo.naturalWidth, H / photo.naturalHeight), pw = photo.naturalWidth * zoom, ph = photo.naturalHeight * zoom;
  const place: [number, number, number, number] = [(W - pw) / 2, (H - ph) * { top: 0, face: 0.2, center: 0.5, bottom: 1 }[focus], pw, ph];
  s.fillStyle = "#fff"; s.fillRect(0, 0, W, H); s.drawImage(photo, ...place);
  const tint = (mode: GlobalCompositeOperation, color: string, alpha = 1) => { s.globalCompositeOperation = mode; s.globalAlpha = alpha; s.fillStyle = color; s.fillRect(0, 0, W, H); };
  tint("color", "#808080");
  // Opens the shadows and then gives back some contrast, for party photographs taken at night.
  s.globalCompositeOperation = "screen"; s.globalAlpha = 0.5; s.drawImage(sheet, 0, 0);
  s.globalCompositeOperation = "soft-light"; s.globalAlpha = 0.6; s.drawImage(sheet, 0, 0);
  tint("color", "#4a7ea8");
  tint("screen", "#0c2a50");
  tint("multiply", "#f4f8fa");
  s.globalCompositeOperation = "source-over";
  // The same grain on a small patch as on the cover.
  const r = random(9), grains = Math.round(1400 * clamp((w * h) / 200_000, 0.15, 1));
  for (let i = 0; i < grains; i++) { s.globalAlpha = r() * 0.1; s.fillStyle = r() > 0.5 ? "#fff" : "#0b2747"; s.fillRect(r() * W, r() * H, scale * (0.6 + r()), scale * (0.6 + r())); }
  tint("destination-in", "#000"); // keeps the sheet opaque before it takes the brushed edge
  s.drawImage(brushedEdge(W, H), 0, 0);
  c.drawImage(sheet, x, y, w, h);
}

/** Without a photograph: ferns printed by the sun, which is how the cyanotype began. */
export function printFerns(c: Context, x: number, y: number, w: number, h: number, scale: number) {
  const sheet = createCanvas(w * scale, h * scale), s = contextOf(sheet);
  s.scale(scale, scale);
  const sky = s.createLinearGradient(0, 0, w * 0.4, h);
  sky.addColorStop(0, "#174d86"); sky.addColorStop(0.5, "#0e3a6b"); sky.addColorStop(1, "#0a2c55");
  s.fillStyle = sky; s.fillRect(0, 0, w, h);
  const frond = (fx: number, fy: number, turn: number, length: number, bend: number, alpha: number) => {
    const n = 34;
    s.fillStyle = s.strokeStyle = `rgba(232,243,250,${alpha})`;
    for (let i = 0, px = fx * w, py = fy * h, d = turn; i < n; i++) {
      const t = i / n, nx = px + (Math.cos(d) * length) / n, ny = py + (Math.sin(d) * length) / n, side = length * 0.27 * Math.pow(Math.sin(Math.PI * clamp(0.12 + t * 0.88)), 0.9);
      s.lineWidth = length * 0.008; s.beginPath(); s.moveTo(px, py); s.lineTo(nx, ny); s.stroke();
      for (const z of [-1, 1]) {
        const b = d + z * (1.15 - t * 0.35);
        for (let j = 1; j <= 9; j++) for (const k of [-1, 1]) {
          const e = j / 9, size = side * 0.17 * (1 - e * 0.75);
          s.save(); s.translate(px + Math.cos(b) * side * e, py + Math.sin(b) * side * e); s.rotate(b + k); s.beginPath(); s.ellipse(size * 0.5, 0, size * 0.56, size * 0.2, 0, 0, TAU); s.fill(); s.restore();
        }
        s.lineWidth = length * 0.004; s.beginPath(); s.moveTo(px, py); s.lineTo(px + Math.cos(b) * side, py + Math.sin(b) * side); s.stroke();
      }
      px = nx; py = ny; d += (bend / n) * (1 + t * 2);
    }
  };
  frond(0.95, 1.02, -1.9, h * 0.95, -0.35, 0.2); frond(0.42, 1.04, -1.42, h * 0.98, 0.34, 0.93); frond(0.86, 0.8, -1.75, h * 0.56, -0.4, 0.8); frond(0.12, 0.62, -1.2, h * 0.44, 0.5, 0.6);
  s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = "destination-in"; s.drawImage(brushedEdge(sheet.width, sheet.height), 0, 0);
  c.drawImage(sheet, x, y, w, h);
}
