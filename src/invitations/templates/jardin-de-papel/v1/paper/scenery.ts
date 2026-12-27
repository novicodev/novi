import { CREAM, clamp, mix, TAU, type Ink } from "./material";

/* The little paper theater of the places: 344 x 330, with its center at 0, 5. */
/** How far something has risen, with a small bounce at the end. */
export const risen = (t: number, from: number) => { const x = clamp((t - from) / 0.2); return x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 3 + 0.12 * Math.sin(x * Math.PI); };

/** Sky, sun and hills on a card; `ground` draws on top of them and does not leave the card. */
export function meadow(c: Ink, ground: () => void, { sky = "#d6f0f9", far = "#9fd4b0", near = "#bfe6c4" } = {}) {
  const outline = () => { c.beginPath(); c.roundRect(-172, -160, 344, 330, 24); };
  c.save(); c.shadowColor = "rgba(10,50,90,.4)"; c.shadowBlur = 36; c.shadowOffsetY = 18; c.fillStyle = near; outline(); c.fill(); c.restore();
  c.save(); outline(); c.clip(); c.fillStyle = sky; c.fillRect(-172, -160, 344, 140);
  c.fillStyle = "#ffcf5a"; c.beginPath(); c.arc(-108, -118, 20, 0, TAU); c.fill();
  c.fillStyle = far; c.beginPath(); c.moveTo(-180, -60); c.quadraticCurveTo(-110, -140, -30, -80); c.quadraticCurveTo(50, -130, 180, -66); c.lineTo(180, 0); c.lineTo(-180, 0); c.fill();
  c.fillStyle = near; c.beginPath(); c.moveTo(-180, -44); c.quadraticCurveTo(-40, -84, 60, -52); c.quadraticCurveTo(120, -36, 180, -54); c.lineTo(180, 200); c.lineTo(-180, 200); c.fill();
  ground(); c.restore();
}
export function house(c: Ink, x: number, y: number, w: number, h: number, [wall, roof, pane]: [string, string, string], t: number, from: number, flatRoof = false) {
  const k = risen(t, from);
  if (!k) return;
  c.save(); c.translate(x, y); c.fillStyle = "rgba(10,40,60,.18)"; c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(w / 2, 0); c.lineTo(w / 2 + h * 0.35 * k, h * 0.16); c.lineTo(-w / 2 + h * 0.35 * k, h * 0.16); c.fill(); c.transform(1, 0, (1 - k) * 0.3, k, 0, 0);
  c.fillStyle = wall; c.fillRect(-w / 2, -h, w, h); c.fillStyle = "rgba(40,0,40,.07)"; c.fillRect(0, -h, w / 2, h);
  c.fillStyle = roof; c.beginPath(); if (flatRoof) c.rect(-w / 2 - 3, -h - 7, w + 6, 10); else { c.moveTo(-w / 2 - 6, -h + 2); c.lineTo(0, -h - w * 0.42); c.lineTo(w / 2 + 6, -h + 2); } c.fill();
  c.fillStyle = pane;
  const columns = Math.max(1, Math.round(w / 20)), floors = Math.floor(h / 24);
  for (let floor = 0; floor < floors; floor++) for (let i = 0; i < columns; i++) { const px = -w / 2 + ((i + 0.5) * w) / columns; c.beginPath(); if (!floor && i === columns >> 1) c.roundRect(px - 5, -17, 10, 17, [5, 5, 0, 0]); else c.roundRect(px - 4, -h + 9 + (floors - 1 - floor) * 22, 8, 11, [4, 4, 0, 0]); c.fill(); }
  c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 1; c.strokeRect(-w / 2, -h, w, h); c.restore();
}
export function tree(c: Ink, x: number, y: number, r: number, color: string, t: number, from: number) {
  const k = risen(t, from);
  if (!k) return;
  c.save(); c.translate(x, y); c.scale(1, k); c.fillStyle = "#8a5a3c"; c.fillRect(-2, -r * 0.9, 4, r * 0.9);
  for (const [a, b, size, tone] of [[0, -1.7, 1, 0], [-0.5, -1.25, 0.72, 0.12], [0.5, -1.2, 0.72, -0.1]]) {
    c.fillStyle = "rgba(0,40,40,.16)"; c.beginPath(); c.arc(a * r + 2, b * r + 3, r * size, 0, TAU); c.fill();
    c.fillStyle = tone >= 0 ? mix(color, "#ffffff", tone) : mix(color, "#0f4f49", -tone); c.beginPath(); c.arc(a * r, b * r, r * size, 0, TAU); c.fill(); c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 1; c.stroke();
  }
  c.restore();
}
/** A chapel whose bell swings. */
export function chapel(c: Ink, x: number, y: number, t: number, from: number) {
  const k = risen(t, from), swing = Math.sin(t * 26) * 0.45 * clamp((t - 0.35) / 0.1) * (1 - 0.8 * clamp((t - 0.8) / 0.2));
  if (!k) return;
  c.save(); c.translate(x, y); c.fillStyle = "rgba(10,40,60,.18)"; c.beginPath(); c.moveTo(-66, 0); c.lineTo(66, 0); c.lineTo(66 + 34 * k, 16); c.lineTo(-66 + 34 * k, 16); c.fill(); c.transform(1, 0, (1 - k) * 0.3, k, 0, 0);
  const wall = (fill: string, ...points: Array<[number, number]>) => { c.fillStyle = fill; c.beginPath(); points.forEach((point) => c.lineTo(...point)); c.closePath(); c.fill(); }, window = (px: number, py: number, w: number, h: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.roundRect(px - w / 2, py - h, w, h, [w / 2, w / 2, 0, 0]); c.fill(); };
  for (const side of [-1, 1]) { wall(side < 0 ? "#ffe7ee" : "#f7d3de", [0, 0], [side * 62, 0], [side * 62, -52], [0, -52]); wall("#e2286a", [side * 26, -50], [side * 70, -50], [side * 58, -72], [side * 26, -72]); window(side * 45, -14, 15, 27, "#ffb154"); }
  c.save(); c.shadowColor = "rgba(60,10,40,.25)"; c.shadowBlur = 10; c.shadowOffsetX = 3; wall(CREAM, [-29, 0], [29, 0], [29, -112], [-29, -112]); c.restore(); wall("rgba(40,0,40,.05)", [0, 0], [29, 0], [29, -112], [0, -112]);
  wall("#b01650", [-36, -110], [36, -110], [0, -162]); wall("rgba(255,255,255,.16)", [-36, -110], [0, -110], [0, -162]);
  c.fillStyle = "#b01650"; c.fillRect(-1.6, -178, 3.2, 18); c.fillRect(-6, -173, 12, 3.2);
  window(0, 0, 25, 42, "#a3124a"); window(0, 0, 18, 36, "#d9501e"); c.fillStyle = "#ffcf5a"; c.beginPath(); c.arc(5, -15, 1.7, 0, TAU); c.fill(); window(0, -66, 27, 38, "#7cc9ea");
  c.save(); c.translate(0, -100); c.rotate(swing); c.fillStyle = "#e8a51e"; c.beginPath(); c.moveTo(-3, 0); c.quadraticCurveTo(-6, 13, -11, 24); c.lineTo(11, 24); c.quadraticCurveTo(6, 13, 3, 0); c.fill(); c.fillStyle = "#a3124a"; c.beginPath(); c.arc(-swing * 6, 26, 3, 0, TAU); c.fill(); c.restore();
  c.restore();
}
/** Side view, with its wheels at y = 0. */
export function bus(c: Ink, x: number, y: number, turn: number) {
  c.save(); c.translate(x, y); c.fillStyle = "rgba(10,40,60,.22)"; c.beginPath(); c.ellipse(0, 3, 84, 6, 0, 0, TAU); c.fill();
  c.save(); c.shadowColor = "rgba(40,0,30,.3)"; c.shadowBlur = 12; c.shadowOffsetY = 5; c.fillStyle = "#e2286a"; c.beginPath(); c.roundRect(-82, -76, 164, 66, [16, 24, 10, 10]); c.fill(); c.restore();
  c.fillStyle = "#ffcf5a"; c.fillRect(-82, -33, 164, 8); c.fillStyle = "rgba(255,255,255,.18)"; c.beginPath(); c.roundRect(-82, -76, 164, 12, [16, 24, 0, 0]); c.fill();
  for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? "#e4f6fd" : CREAM; c.beginPath(); c.roundRect(-72 + i * 31, -64, 26, 26, 5); c.fill(); }
  c.fillStyle = "#c3e9f7"; c.beginPath(); c.roundRect(53, -64, 24, 28, [4, 13, 4, 4]); c.fill();
  for (const wheel of [-46, 46]) { c.save(); c.translate(wheel, -9); c.rotate(turn); c.fillStyle = "#5a2a4c"; c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.fill(); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? "#ffb154" : CREAM; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 8, (i * TAU) / 6, ((i + 1) * TAU) / 6); c.fill(); } c.restore(); }
  c.restore();
}
