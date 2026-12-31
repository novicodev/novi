import type { TimeLeft } from "@/invitations/kit/countdown/useCountdown";
import type { Drawing, StopContext } from "./journey";
import { bodyRow, buttonRow, type Row } from "./layout";
import { BODY, clamp, ease, lerp, part, petal, random, TAU, write, type Ink, type Point } from "./material";

type Build = (context: StopContext) => Drawing;

/** The name above, the giant flower, and everything else below it. */
export const cover: Build = ({ W, H, tall, u, left, theme, texts, still, photo, facts }) => {
  const framed = still && photo?.naturalWidth, width = tall ? W * 0.85 : W * 0.44;
  const name: Row = { key: "name", size: tall ? W * 0.245 : H * 0.27, color: theme.title, leading: 1.02, height: H * (tall ? 0.21 : 0.42), min: 24 };
  // On a short screen the greeting takes the place of the hint, so that nothing covers the flower.
  const near = Boolean(facts.greeting) && tall && H < W * 1.9;
  const low: Row[] = [{ key: "kicker", size: (near ? 35 : tall ? 42 : 58) * u, color: theme.title, leading: 1.1 }, bodyRow("date", (tall ? 18 : 23) * u, theme.text, { before: 4 * u }), { key: "guest", size: (near ? 25 : tall ? 28 : 36) * u, color: theme.strong, leading: 1.16, before: (near ? 4 : 8) * u, height: (tall ? 56 : 88) * u }, ...(near ? [] : [bodyRow("hint", (tall ? 15 : 17) * u, theme.text, { before: (tall ? 10 : 16) * u })])];
  if (tall) { texts.stack(width, [name], "center").place(W / 2, H * 0.06); const foot = texts.stack(width, low); foot.place(left, H * 0.965 - foot.height); }
  else { const all = texts.stack(width, [name, { ...low[0], before: 14 * u }, ...low.slice(1)]); all.place(left, (H - all.height) / 2); }
  const frame = framed ? photoPetal({ photo, focus: facts.focus, x: tall ? W * 0.74 : W * 0.55, y: H * (tall ? 0.78 : 0.94), h: H * (tall ? 0.26 : 0.4) }) : null;
  return { draw() {}, over(c) { if (frame) frame(c); } };
};

/** The outline of a petal that stands on `y`. `side` goes from -1 to 1 and `up` from 0 to 1. */
export const petalShape = (x: number, y: number, a: number, h: number, open = 1) => (side: number, up: number): Point => {
  const wide = a * (0.16 + 0.84 * Math.sin((clamp(up / 0.74) * Math.PI) / 2) ** 1.25) * Math.sqrt(Math.max(0.02, 1 - clamp((up - 0.64) / 0.4) ** 2.5)), wave = up ** 5 * (0.018 * Math.sin(side * 5.3 + 1) + 0.008 * Math.sin(side * 11));
  return [x + side * wide * open * (1 + 0.035 * Math.sin(up * 11 + side)), y - up * h * (1 + wave) * lerp(0.7, 1, open)];
};
export function trace(c: Ink, at: ReturnType<typeof petalShape>) {
  c.beginPath(); for (let i = 0; i <= 60; i++) c.lineTo(...at(-1, i / 60)); for (let i = -20; i <= 20; i++) c.lineTo(...at(i / 20, 1)); for (let i = 60; i >= 0; i--) c.lineTo(...at(1, i / 60)); c.closePath();
}
/** The photograph cut as a petal, with a pale edge. */
function photoPetal({ photo, focus, x, y, h }: { photo: HTMLImageElement | null; focus: "center" | "top" | "bottom"; x: number; y: number; h: number }) {
  const a = h * 0.46, edge = petalShape(x, y + h * 0.025, a * 1.055, h * 1.05), inside = petalShape(x, y, a, h);
  return (c: Ink) => {
    c.save(); c.shadowColor = "rgba(86,12,34,.35)"; c.shadowBlur = 34; c.shadowOffsetY = 14; c.fillStyle = "#fffaf6"; trace(c, edge); c.fill(); c.restore();
    c.save(); trace(c, inside); c.clip();
    if (photo?.naturalWidth) { const w = a * 2.1, k = Math.max(w / photo.naturalWidth, (h * 1.04) / photo.naturalHeight), pw = photo.naturalWidth * k, ph = photo.naturalHeight * k; c.drawImage(photo, x - pw / 2, y - h * 1.02 + (h * 1.04 - ph) * { top: 0, center: 0.35, bottom: 1 }[focus], pw, ph); }
    c.restore();
  };
}
export const portrait: Build = ({ photo, facts, W, H, tall, u }) => {
  const h = tall ? Math.min(H * 0.84, W * 0.98) : H * 0.86, x = tall ? W * 0.49 : W * 0.46, y = (H + h) / 2, frame = photoPetal({ photo, focus: facts.focus, x, y, h });
  return {
    draw(c, t) { for (const [i, dx, dy, size, angle] of [[1, -0.42, -0.86, 150, -0.9], [2, 0.44, -0.78, 130, 0.8], [3, -0.46, -0.26, 120, -2.2]] as const) petal(c, i, x + dx * h, y + dy * h, size * u * (0.9 + 0.1 * t), angle, 0.85); frame(c); },
    over(c, t) { for (const [i, dx, dy, size, angle] of [[0, -0.34, 0.0, 140, 1.4], [2, -0.2, 0.05, 110, 0.4]] as const) petal(c, i, x + dx * h, y + dy * h, size * u, angle + t * 0.1, 0.8); },
  };
};

export const message: Build = ({ W, H, tall, u, left, cy, theme, texts }) => {
  const rows = [{ key: "text", size: (tall ? 38 : 62) * u, color: theme.title, leading: 1.12, height: H * (tall ? 0.42 : 0.6), min: 16 }, bodyRow("hosts", (tall ? 18 : 23) * u, theme.text, { before: 16 * u, height: 100 * u })];
  const text = texts.stack(tall ? W * 0.85 : W * 0.34, rows);
  text.place(left, tall ? Math.min(H * 0.575, H * 0.96 - text.height) : cy - text.height / 2);
  return { draw() {} };
};

/** Every second a petal comes down and stays on the pile. */
export const countdown: Build = ({ W, H, full, tall, u, left, theme, texts, still, play }) => {
  const next = random(9), pile = Array.from({ length: tall ? 26 : 56 }, (_, i, all = tall ? 26 : 56) => { const x = i / (all - 1) + (next() - 0.5) * 0.08; return { kind: i % 4, x: x * W, y: full + (6 - next() * 40 * (1 - Math.abs(x - 0.5) * 0.9)) * u, size: (112 + next() * 60) * u, angle: next() * TAU, turn: 0.5 + next() * 0.4 }; });
  const air: Array<{ kind: number; x: number; end: number; spin: number; time: number }> = [], landed: typeof pile = [], top = H * (tall ? 0.29 : 0.2), size = tall ? W * 0.47 : H * 0.42;
  texts.stack(tall ? W * 0.5 : W * 0.3, [{ key: "title", size: (tall ? 38 : 54) * u, color: theme.title, leading: 1.1 }]).place(left, top);
  const base = top + (tall ? 42 : 60) * u + size * 0.86;
  let time: TimeLeft = { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: false }, count = 0, running = false, seen = false;
  return {
    alive: true,
    tick(now) {
      const changed = now.seconds !== time.seconds; time = now;
      if (!changed || still || !seen || now.isExpired) return;
      count += 1; air.push({ kind: count % 4, x: 0.12 + ((count * 0.618) % 1) * 0.76, end: full - (8 + ((count * 7) % 30)) * u, spin: count * 2.4, time: 0 });
      if (running) return;
      running = true;
      play((elapsed) => {
        for (const item of air) item.time += elapsed / 3400;
        while (air[0]?.time >= 1) { const { kind, x, end, spin } = air.shift()!; landed.push({ kind, x: x * W + Math.sin(5 + spin) * 34 * u, y: end, size: 104 * u, angle: spin + 5, turn: 0.75 }); if (landed.length > 60) landed.shift(); }
        return (running = air.length > 0);
      });
    },
    draw(c, t) {
      seen = t > 0 && t < 1;
      const days = String(time.days), k = part(t, 0, 0.25);
      c.save(); c.globalAlpha *= k; const drawn = write(c, days, left - size * 0.03, base, size, theme.strong, { align: "left", width: W * (tall ? 0.85 : 0.4) }); c.restore();
      write(c, time.days === 1 ? "día" : "días", left, base + Math.max(36, drawn * 0.24) * (tall ? 1 : 0.86), (tall ? 38 : 50) * u, theme.title, { align: "left" });
      const y = base + Math.max(36, drawn * 0.24) * (tall ? 1 : 0.86) + (tall ? 46 : 58) * u, column = (tall ? 84 : 110) * u;
      ([["hours", "horas"], ["minutes", "minutos"], ["seconds", "segundos"]] as const).forEach(([unit, label], i) => { c.save(); c.globalAlpha *= part(t, 0.08 + i * 0.06, 0.3 + i * 0.06); write(c, String(time[unit]).padStart(2, "0"), left + i * column, y, (tall ? 32 : 42) * u, theme.strong, { align: "left" }); write(c, label, left + i * column, y + (tall ? 21 : 27) * u, Math.max(14.5, (tall ? 15.5 : 19) * u), theme.text, { align: "left", family: BODY }); c.restore(); });
    },
    over(c, t) {
      const fallen = still ? 1 : part(t, 0, 0.5);
      pile.slice(0, Math.ceil(pile.length * fallen)).forEach(({ kind, x, y, size: side, angle, turn }) => petal(c, kind, x, y, side, angle, turn));
      for (const { kind, x, y, size: side, angle, turn } of landed) petal(c, kind, x, y, side, angle, turn);
      for (const { kind, x, end, spin, time: z } of air) { const wave = Math.cos(z * 9 + spin); petal(c, kind, x * W + Math.sin(z * 5 + spin) * 34 * u, lerp(-60 * u, end, z * z * 0.6 + z * 0.4), 104 * u, spin + z * 5, lerp(wave * 0.55 + 0.45 * Math.sign(wave), 0.75, ease((z - 0.8) / 0.2))); }
    },
  };
};

/** A clock of twelve petals for each moment, with its hour in full color. */
export const date: Build = ({ facts, W, H, tall, u, left, theme }) => {
  const { moments } = facts, n = moments.length, number = tall ? Math.min(W * 0.52, H * 0.25) : H * 0.46, alone = n === 1;
  const place = tall ? { x: W / 2, y: H * (alone ? 0.7 : 0.665), step: (W * 0.94) / n, r: Math.min(alone ? 146 * u : ((W * 0.94) / n) * 0.39, H * (alone ? 0.18 : 0.13)) } : { x: W * 0.7, y: H * (alone ? 0.5 : 0.46), step: (W * 0.52) / n, r: Math.min(alone ? 240 * u : ((W * 0.52) / n) * 0.44, H * 0.3) };
  const clock = (c: Ink, x: number, y: number, r: number, hour: number, t: number) => {
    for (let i = 1; i <= 12; i++) {
      const chosen = i === hour, k = chosen ? part(t, 0.4, 0.66) : part(t, (i % 12) * 0.03, (i % 12) * 0.03 + 0.15), angle = (i * TAU) / 12;
      if (!k) continue;
      const side = r * 1.1 * (chosen ? 1.22 : 0.92) * k, away = r * (chosen ? 0.7 : 0.6);
      c.save(); c.globalAlpha *= chosen ? 1 : 0.34; petal(c, chosen ? 0 : 3, x + Math.sin(angle) * away, y - Math.cos(angle) * away, side, angle); c.restore();
    }
    c.fillStyle = theme.back; c.beginPath(); c.arc(x, y, r * 0.4, 0, TAU); c.fill();
  };
  return { draw(c, t) {
    const y = tall ? H * 0.09 : H * 0.16, weekday = (tall ? 34 : 52) * u, base = y + weekday * 0.6 + number * 0.84;
    write(c, facts.weekday, left, y + weekday * 0.4, weekday, theme.title, { align: "left" }); write(c, String(facts.day), left - number * 0.02, base, number, theme.strong, { align: "left" });
    write(c, facts.month, tall ? W - left : left, base + (tall ? 38 : 92) * u, (tall ? 48 : 88) * u, theme.title, { align: tall ? "right" : "left", width: W * 0.8 });
    write(c, facts.year, tall ? left : left + 4 * u, base + (tall ? 38 : 134) * u, (tall ? 24 : 32) * u, theme.title, { align: "left" });
    moments.forEach(({ hour, label, time }, i) => {
      const x = place.x + (i - (n - 1) / 2) * place.step, { r } = place, shown = part(t, 0.3, 0.5), at = Number(time.slice(0, 2)) % 12 || 12, below = place.y + r * (alone ? 1.42 : 1.28) + 25 * u, words = Math.max(14.5, (tall ? 17 : 21) * u);
      clock(c, x, place.y, r, at, clamp(t * 1.1 - i * 0.08));
      c.save(); c.globalAlpha *= shown;
      if (alone) { write(c, hour, x, place.y + r * 0.08, r * 0.24, theme.title, { width: r * 0.74 }); write(c, label, x, below - 4 * u, words, theme.text, { family: BODY }); }
      else { write(c, hour, x, below, (tall ? 30 : 36) * u, theme.title, { width: place.step * 0.84 }); write(c, label, x, below + words * 1.35, words, theme.text, { family: BODY, width: place.step * 0.96 }); }
      c.restore();
    });
  } };
};

/** A petal seen as a map: its veins are the streets. The map is a drawing; the button opens the real one. */
export const reception: Build = ({ W, H, tall, u, left, theme, texts }) => {
  const info = texts.stack(tall ? W * 0.85 : W * 0.38, [{ key: "title", size: (tall ? 46 : 72) * u, color: theme.title, leading: 1.04, height: H * (tall ? 0.16 : 0.3), min: 22 }, { key: "when", size: (tall ? 24 : 32) * u, color: theme.strong, leading: 1.2, before: 4 * u }, bodyRow("address", (tall ? 18 : 22) * u, theme.text, { before: 4 * u, height: 76 * u }), ...(tall ? [] : [buttonRow(tall, u, theme.button)])]);
  const top = tall ? H * 0.05 : (H - info.height) / 2; info.place(left, top);
  const button = tall ? texts.stack(W * 0.85, [buttonRow(tall, u, theme.button)], "center") : null, foot = button?.height ? H * 0.965 - button.height : H * 0.985;
  button?.place(W / 2, foot);
  const y = tall ? foot - 14 * u : H * 0.96, h = tall ? Math.min(y - top - info.height - 22 * u, W * 1.12) : H * 0.9, a = Math.min(h * 0.46, W * 0.47), x = tall ? W / 2 : W * 0.72, s = h / 400, spine = (up: number) => 0.1 * Math.sin(up * 4.2);
  return { draw(c, t) {
    const at = petalShape(x, y, a, h, part(t, -0.35, 0.2));
    c.save(); c.shadowColor = "rgba(86,12,34,.45)"; c.shadowBlur = 40; c.shadowOffsetY = 18; const skin = c.createLinearGradient(0, y, 0, y - h); skin.addColorStop(0, "#ff9d86"); skin.addColorStop(0.32, "#ffd3c2"); skin.addColorStop(1, "#fff3ea"); c.fillStyle = skin; trace(c, at); c.fill(); c.restore();
    c.save(); trace(c, at); c.clip(); const light = c.createRadialGradient(x - a * 0.4, y - h * 0.72, 0, x, y - h * 0.5, h * 0.7); light.addColorStop(0, "rgba(255,255,255,.7)"); light.addColorStop(1, "rgba(214,54,49,.12)"); c.fillStyle = light; c.fillRect(0, y - h - 20, W, h + 40);
    const line = (points: Point[], width: number, color: string, k = 1) => {
      const end = k * (points.length - 1), whole = Math.floor(end); if (end <= 0) return;
      c.strokeStyle = color; c.lineWidth = width * s; c.lineCap = c.lineJoin = "round"; c.beginPath(); points.slice(0, whole + 1).forEach((point) => c.lineTo(...point));
      if (whole < points.length - 1) c.lineTo(lerp(points[whole][0], points[whole + 1][0], end - whole), lerp(points[whole][1], points[whole + 1][1], end - whole)); c.stroke();
    };
    const avenue = (from: number, to: number, count = 41) => Array.from({ length: count }, (_, i) => { const up = lerp(from, to, i / (count - 1)); return at(spine(up), up); });
    const branch = ([from, side, length, rise]: number[]) => Array.from({ length: 21 }, (_, i) => { const z = i / 20; return at(spine(from) + side * z * length, from + rise * z ** 0.8 + 0.015 * Math.sin(z * 7 + from * 20)); });
    const streets = [[0.17, 1, 1, 0.2], [0.22, -1, 1, 0.21], [0.33, 1, 1.02, 0.2], [0.4, -1, 1.02, 0.19], [0.5, 1, 1.02, 0.175], [0.58, -1, 1.02, 0.15], [0.67, 1, 1.02, 0.13], [0.75, -1, 1.02, 0.1], [0.83, 1, 1.02, 0.06]].map(branch);
    const cross = ([i, from, j, to]: number[]) => { const one = streets[i][Math.round(from * 20)], two = streets[j][Math.round(to * 20)]; return Array.from({ length: 9 }, (_, k): Point => [lerp(one[0], two[0], k / 8) + Math.sin((k / 8) * Math.PI) * 5 * s, lerp(one[1], two[1], k / 8)]); };
    const crosses = [[0, 0.55, 2, 0.45], [2, 0.45, 4, 0.5], [4, 0.5, 6, 0.55], [6, 0.55, 8, 0.5], [1, 0.5, 3, 0.55], [3, 0.55, 5, 0.45], [5, 0.45, 7, 0.6], [2, 0.8, 4, 0.8], [3, 0.85, 5, 0.8], [4, 0.78, 6, 0.8]].map(cross);
    const lake = part(t, 0.3, 0.55), [lx, ly] = at(-0.56, 0.66); c.fillStyle = "rgba(122,190,150,.55)"; c.beginPath(); c.ellipse(lx, ly, 30 * s * lake, 17 * s * lake, -0.5, 0, TAU); c.fill();
    for (const [wider, color] of [[4, "rgba(214,72,66,.22)"], [0, "#fffaf6"]] as const) { line(avenue(0, 1), 11 + wider, color, part(t, 0.02, 0.5)); streets.forEach((points, i) => line(points, (i % 3 ? 5.5 : 7.5) + wider * 0.8, color, part(t, 0.06 + i * 0.03, 0.3 + i * 0.03))); crosses.forEach((points) => line(points, 3.6 + wider * 0.7, color, part(t, 0.3, 0.55))); }
    const route = [...avenue(0.05, 0.5, 25), ...streets[4].slice(1, 11), ...crosses[2].slice(1), ...streets[6].slice(12, 16)];
    line(route, 7.5, "#560c22", part(t, 0.42, 0.82)); c.restore();
    const pin = part(t, 0.78, 0.92); if (!pin) return;
    c.save(); c.translate(...route[route.length - 1]); c.scale(pin * s * 1.15, pin * s * 1.15); c.fillStyle = "rgba(86,12,34,.25)"; c.beginPath(); c.ellipse(0, 3, 12, 5, 0, 0, TAU); c.fill();
    c.fillStyle = "#d63631"; c.strokeStyle = "#ffffff"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-30, -34, -16, -60, 0, -60); c.bezierCurveTo(16, -60, 30, -34, 0, 0); c.fill(); c.stroke(); c.fillStyle = "#ffffff"; c.beginPath(); c.arc(0, -37, 7, 0, TAU); c.fill(); c.restore();
  } };
};
