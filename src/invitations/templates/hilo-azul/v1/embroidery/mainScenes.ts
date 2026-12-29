import { SIGNATURE_ROOM } from "@/invitations/kit/signature/signature";
import { printFerns, printPhoto } from "./cyanotype";
import { fitName, measure, stackText, type TextMap } from "./fitText";
import { BLOCK, frame, redThread, SANS, SCRIPT, SERIF, vine, type SceneBuilder, type StitchGroup } from "./scene";
import { along, C, circle, clamp, crossStitch, curve, daisy, drawCloth, drawFolds, drawStitch, flower, knots, leaf, random, rose, satin, TAU, type Context, type FlowerOptions, type Point, type Stitch } from "./thread";

const cream = "#fff0c9";

/** The photograph printed in blue, a vine on its edge and the name sewn over it. */
export const cover: SceneBuilder = (W, h, { facts, copy, photo, scale, full }) => {
  const { v, u } = frame(W, h), G: StitchGroup[] = [];
  const fh = v ? Math.min(h * 0.8, W * 1.64) : h * 0.95, fw = (fh * 900) / 1640, fx = v ? (W - fw) / 2 : W * 0.6, fy = v ? h * 0.012 : h * 0.025;
  const { lines, size } = fitName(facts.name, v ? W * 0.885 : facts.name.length < 9 ? W * 0.6 : W * 0.52, v ? h * 0.2 : h * 0.42, v ? h * 0.235 : h * 0.66, SCRIPT);
  const n = lines.length, line = size * 0.94, greets = (v ? 22 : 30) * u, column = v ? W * (copy.guest ? 0.68 : 0.74) : W * 0.42, height = (!copy.guest ? 70 : measure(copy.guest, greets, SERIF) > column ? 130 : 104) * u, tail = size * (/[gjpqy]/.test(lines[n - 1]) ? 0.32 : 0.1) + 5 * u;
  const fv = v ? Math.min(fh, Math.min(h * 0.865, h - height - tail) - (n - 1) * line - size * 0.42 - fy) : fh, y0 = v ? fy + fv + size * 0.42 : h * 0.6 - (n - 1) * line * 0.5, y1 = y0 + (n - 1) * line;
  const lastWidth = measure(lines[n - 1], size, SCRIPT), lastX = v ? (W - lastWidth) / 2 + W * 0.01 : W * 0.055;
  const P = (a: number, b: number): Point => [fx + a * fw, fy + b * fv], k = fw / 366;
  const F = (a: number, b: number, R: number, options: FlowerOptions) => flower(...P(a, b), R * k, { w: 1.6 * k, ...options });
  const green = vine([P(0.1, 0.93), P(0.05, 0.74), P(0.17, 0.57), P(0.07, 0.4), P(0.15, 0.22), P(0.33, 0.1), P(0.56, 0.075)], 1.05 * k, 11);
  G.push({ a: 0, b: 0.34, p: green.stem }, { a: 0.1, b: 0.46, p: green.leaves });
  G.push({ a: 0.22, b: 0.52, p: F(0.115, 0.8, 47, { s: 2, turn: 0.3 }) });
  G.push({ a: 0.3, b: 0.58, p: [...F(0.2, 0.575, 33, { c0: C.gold, c1: cream, cc: C.honey, s: 5, turn: 1 }), ...rose(...P(0.055, 0.64), 19 * k, { c0: C.red, c1: C.blush, w: 2.7 * k })] });
  G.push({ a: 0.38, b: 0.66, p: [...F(0.085, 0.385, 40, { c0: C.red, c1: C.blush, s: 8, turn: 0.8 }), ...daisy(...P(0.235, 0.45), 17 * k)] });
  G.push({ a: 0.46, b: 0.74, p: [...rose(...P(0.165, 0.215), 25 * k, { w: 3 * k }), ...daisy(...P(0.055, 0.275), 16 * k, { turn: 0.3 }), ...F(0.34, 0.092, 30, { s: 12, turn: 0.1 }), ...daisy(...P(0.47, 0.055), 14 * k, { color: "#ffe7b0" })] });
  G.push({ a: 0.6, b: 0.8, p: knots(...P(0.6, 0.07), 9, 16 * k, C.pink, random(6), 2.5 * k) });
  lines.forEach((text, i) => {
    const x = v ? (W - measure(text, size, SCRIPT)) / 2 + W * 0.01 : lastX, q = Math.max(1, size / 135);
    G.push({ a: 0.12 + (0.8 * i) / n, b: 0.12 + (0.8 * (i + 1)) / n, needle: true, p: satin(text, x, y0 + i * line, size, SCRIPT, { color2: C.wine, step: 1.5 * q, w: 2 * q, max: size * 0.16 }) });
  });
  const exit = v ? 0.86 : 0.5, x1 = lastX + lastWidth - size * 0.02, rest = h - y1;
  G.push({ a: 0.9, b: 1, needle: true, p: redThread([[x1, y1 - size * 0.1], [Math.min(W * 0.97, x1 + 18 * u), y1 + rest * 0.3], [W * exit - 26 * u, y1 + rest * 0.62], [W * exit, full]]) });
  const T: TextMap = {}, small = (v ? 18 : 22) * u;
  stackText(T, W * 0.06, v ? Math.max(y1 + tail, Math.min(y1 + rest * 0.4, h - height)) : y1 + size * 0.3, column, [
    { k: "kicker", t: copy.kicker, s: (v ? 23 : 34) * u, f: SERIF, c: C.deepBlue, leading: 1.36 }, { k: "date", t: copy.date, s: small, f: SANS, c: C.blue, leading: 1.25 },
    { k: "guest", t: copy.guest, s: greets, f: SERIF, c: C.wine, leading: 1.2, before: 7 * u, height: greets * 2.45, min: 0.6 },
  ]);
  return { ground: C.cloth, G, T, exit, before: (c) => (photo ? printPhoto(c, photo, fx, fy, fw, fv, scale, facts.focus) : printFerns(c, fx, fy, fw, fv, scale)) };
};

export const message: SceneBuilder = (W, h, { copy, enter, full }) => {
  const { v, u } = frame(W, h), exit = v ? 0.16 : 0.24, G: StitchGroup[] = [], T: TextMap = {}, x0 = v ? W * 0.1 : W * 0.36;
  const end = stackText(T, x0, v ? h * 0.2 : h * 0.22, v ? W * 0.82 : W * 0.5, [
    { k: "text", t: copy.text, s: (v ? 28.5 : 46) * u, f: SERIF, c: C.deepBlue, height: v ? h * 0.46 : h * 0.5, min: 0.5 },
    { k: "hosts", t: copy.hosts, s: (v ? 18.5 : 22) * u, f: SANS, c: C.blue, leading: 1.4, before: 20 * u, height: 80 * u },
  ]);
  G.push({ a: 0, b: 0.95, needle: true, p: redThread([[W * enter, 0], [W * (enter - 0.05), h * 0.06], [W * 0.55, h * 0.115], [W * 0.22, h * 0.1], [x0 * 0.5, h * 0.2], [x0 * 0.42, end * 0.72], [x0 * 0.5, end + (h - end) * 0.3], [W * (exit - 0.02), h * 0.93], [W * exit, full]]) });
  const k = v ? u : u * 1.5, P = (a: number, b: number): Point => [W * 0.97 - a * 150 * k, h * 0.985 - b * 150 * k];
  const green = vine([[P(0.05, 0)[0], full + 10], P(0.25, 0.35), P(0.62, 0.52), P(1, 0.46), P(1.28, 0.62)], k * 1.15, 21, false);
  G.push({ a: 0.3, b: 0.7, p: [...green.stem, ...green.leaves] });
  G.push({ a: 0.5, b: 1, p: [
    ...flower(...P(0.38, 0.4), 45 * k, { c0: C.blue, c1: C.sky, s: 4, turn: 0.4, w: 1.6 * k }), ...rose(...P(0.86, 0.6), 22 * k, { c0: C.red, w: 2.8 * k }), ...daisy(...P(0.72, 0.3), 18 * k, { color: "#ffd97e", cc: C.honey }),
    ...flower(...P(0.08, 0.86), 28 * k, { c0: C.red, c1: C.blush, s: 14, w: 1.5 * k }), ...knots(...P(1.32, 0.66), 9, 14 * k, C.red, random(3), 2.5 * k),
  ] });
  return { ground: C.cloth, G, T, exit };
};

function drawHoop(c: Context, x: number, y: number, R: number, g: number) {
  c.save(); c.shadowColor = "rgba(2,14,32,.6)"; c.shadowBlur = g * 4.4; c.shadowOffsetY = g * 2; c.strokeStyle = "#c89055"; c.lineWidth = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.stroke(); c.restore();
  const ring = (radius: number, from: number, to: number, width: number, color: string, dx = 0, dy = 0) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(x - dx, y - dy, radius, from, to); c.stroke(); };
  ([[1, "#a86f38"], [0.86, "#d29f63"], [0.5, "#e4b97f"], [0.16, "#f3d6a6"]] as const).forEach(([w, color], i) => ring(R, 0, TAU, g * w, color, i * g * 0.03, i * g * 0.05));
  const r = random(8);
  for (let i = 0; i < 90; i++) { const a = r() * TAU, d = R + (r() - 0.5) * g * 0.8; ring(d, a, a + 0.1 + r() * 0.35, 0.6, `rgba(110,62,22,${0.08 + r() * 0.16})`); }
  ring(R - g * 0.1, 0, TAU, 0.9, "rgba(80,42,14,.55)");
  c.save(); c.translate(x, y - R - g * 0.7);
  const brass = c.createLinearGradient(-g, 0, g, 0);
  brass.addColorStop(0, "#8d7340"); brass.addColorStop(0.4, "#f5e3a8"); brass.addColorStop(1, "#9d7f42");
  c.fillStyle = brass; c.beginPath(); c.roundRect(-g * 1.05, -g * 0.42, g * 2.1, g * 0.84, g * 0.2); c.fill(); c.beginPath(); c.roundRect(-g * 0.36, -g * 1.15, g * 0.72, g * 0.8, g * 0.2); c.fill();
  c.strokeStyle = "rgba(70,50,10,.6)"; c.lineWidth = 0.8;
  for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(i * g * 0.13, -g * 1.1); c.lineTo(i * g * 0.13, -g * 0.4); c.stroke(); }
  c.restore();
}
/** An embroidery hoop: the days in cross stitch and one stitch around it every second. */
export const countdown: SceneBuilder = (W, h, { copy, days, enter, full }) => {
  const { v, u, tall } = frame(W, h), R = v ? Math.min(W * 0.405, h * 0.225) : h * 0.33, x = v ? W * 0.5 : W * 0.33, y = v ? h * (0.425 + 0.03 * tall) : h * 0.52, exit = v ? 0.84 : 0.9, G: StitchGroup[] = [], k = R / 158;
  const cell = Math.max(2, Math.round(Math.min((R * 1.28) / crossStitch(String(days), 0, 0, 23, 1, BLOCK).width, R * 0.034) * 2) / 2);
  G.push({ a: 0.02, b: 0.3, needle: true, p: redThread([[W * enter, 0], ...(v && enter > 0.5 ? [[W * 0.5, h * 0.022], [W * 0.09, h * 0.045]] : [[W * (enter + (v ? 0.02 : 0)), h * 0.05]]) as Point[], [x - R * 1.12, y - R * 0.95], [x - R * 1.16, y - R * 0.1], [x - R * 0.93, y + R * 0.12]]) });
  G.push({ a: 0.22, b: 0.72, needle: true, p: crossStitch(String(days), x, y - R * 0.06, 23, cell, BLOCK, { color2: C.pink }).stitches });
  G.push({ a: 0.5, b: 0.75, p: crossStitch(days === 1 ? "día" : "días", x, y + R * 0.45, 13, cell * 0.8, BLOCK, { color: C.blue }).stitches });
  const A = (a: number): Point => [x + Math.cos(a) * R, y + Math.sin(a) * R];
  const left = vine([A(2.75), [x - R * 0.97, y + R * 0.64], A(2.12), [x - R * 0.18, y + R * 1.1]], k * 1.1, 5), right = vine([A(-0.42), [x + R * 0.87, y - R * 0.72], A(-1.02), [x + R * 0.3, y - R]], k, 9);
  G.push({ a: 0.55, b: 0.8, p: [...left.stem, ...right.stem, ...left.leaves, ...right.leaves] });
  G.push({ a: 0.66, b: 1, p: [
    ...flower(...A(2.42), 40 * k, { c0: C.red, c1: C.blush, s: 3, w: 1.6 * k }), ...rose(...A(2), 19 * k, { c0: C.gold, c1: cream, w: 2.7 * k }), ...daisy(...A(2.82), 17 * k),
    ...flower(...A(-0.72), 30 * k, { s: 6, w: 1.5 * k }), ...daisy(...A(-1.03), 15 * k), ...knots(...A(-0.4), 8, 13 * k, C.gold, random(2), 2.3 * k),
  ] });
  const by = v ? Math.min(h * 0.8, y + R * (1.62 + 0.2 * tall)) : h * 0.6, bx = (v ? [0.2, 0.5, 0.8] : [0.62, 0.75, 0.88]).map((a) => a * W), small = (v ? 2.75 : 3.9) * u;
  G.push({ a: 0.8, b: 1, p: redThread(v
    ? [[x + R * 0.96, y + R * 0.1], [x + R * 1.14, y + R * 0.5], [W * 0.93, y + R * 1.25], [W * 0.965, by], [W * exit + 8 * u, h * 0.93], [W * exit, full]]
    : [[x + R * 0.6, y + R * 0.8], [x + R, y + R * 1.16], [W * 0.7, h * 0.87], [W * 0.84, h * 0.9], [W * exit, full]]) });
  const T: TextMap = { title: { x: v ? W * 0.5 : W * 0.62, y: v ? Math.min(h * (0.072 + 0.045 * tall), y - R * 1.21 - 66 * u) : h * 0.24, s: (v ? 27 : 44) * u, f: SERIF, c: C.white, align: v ? "center" : undefined, leading: 1.22, lines: copy.title.split("\n") } };
  const sewn = new Map<string, Stitch[]>(); // each number is worked out once, not on every frame
  const digits = (value: number, i: number) => {
    const key = `${i}:${value}`, stitches = sewn.get(key) ?? crossStitch(String(value).padStart(2, "0"), bx[i], by, 17, small, BLOCK, { color: C.white }).stitches;
    sewn.set(key, stitches);
    return stitches;
  };
  ["horas", "minutos", "segundos"].forEach((text, i) => { T[`unit${i}`] = { x: bx[i], y: by + small * 8.5 + 8 * u, s: 16.5 * (v ? u : u * 1.15), f: SANS, c: C.mist, align: "center", lines: [text], label: true }; });
  return {
    ground: C.blue, G, T, exit,
    before: (c) => {
      c.save(); c.beginPath(); c.arc(x, y, R, 0, TAU); c.clip(); drawCloth(c, W, h, "#f4f6f6", { aida: cell < 4 ? cell * 2 : cell });
      const shine = c.createRadialGradient(x - R * 0.3, y - R * 0.4, R * 0.2, x, y, R);
      shine.addColorStop(0, "rgba(255,255,255,.35)"); shine.addColorStop(0.75, "rgba(10,40,80,.03)"); shine.addColorStop(1, "rgba(10,40,80,.3)");
      c.fillStyle = shine; c.fillRect(x - R, y - R, 2 * R, 2 * R); c.restore(); drawHoop(c, x, y, R, R * 0.105);
    },
    live: (c, clock, p) => {
      const round = 60 - clock.seconds; // the clock goes down and the thread goes up: the round closes at :00 and :59 starts the next
      for (let i = 0; i < 60; i++) {
        const a = (i * TAU) / 60 - TAU / 4 + 0.02, b = a + (TAU / 60) * 0.62, q = R * 0.85;
        if (i < round) drawStitch(c, [x + Math.cos(a) * q, y + Math.sin(a) * q, x + Math.cos(b) * q, y + Math.sin(b) * q, 3.1 * k, i % 5 ? C.red : C.gold]);
        else { c.fillStyle = "rgba(20,60,105,.3)"; c.beginPath(); c.arc(x + Math.cos(a) * q, y + Math.sin(a) * q, 0.9, 0, TAU); c.fill(); }
      }
      if (p > 0.35) [clock.hours, clock.minutes, clock.seconds].forEach((value, i) => {
        const stitches = digits(value, i);
        stitches.slice(0, Math.floor(stitches.length * clamp((p - 0.35) / 0.3))).forEach((s) => drawStitch(c, s));
      });
    },
  };
};

function clockFace(x: number, y: number, r: number, time: string): Stitch[] {
  const [hours, minutes] = time.split(":").map(Number), q = r / 47, out = along(circle(x, y, r, -TAU / 4, TAU * 0.75), { length: 7 * q, gap: 0, w: 2.6 * q, color: C.blue });
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12, cos = Math.cos(a) * r, sin = Math.sin(a) * r;
    out.push(i % 3 ? [x + cos * 0.82, y + sin * 0.82, 0, 0, 1.6 * q, C.sky, "knot"] : [x + cos * 0.74, y + sin * 0.74, x + cos * 0.88, y + sin * 0.88, 2.4 * q, C.blue]);
  }
  for (const [turn, reach, w] of [[minutes / 60, 0.66, 2.6], [((hours % 12) + minutes / 60) / 12, 0.44, 3.4]]) for (const z of [-0.3, 0.3]) {
    const a = turn * TAU - TAU / 4;
    out.push([x - Math.sin(a) * z * w, y + Math.cos(a) * z * w, x + Math.cos(a) * r * reach, y + Math.sin(a) * r * reach, w * q, C.red]);
  }
  out.push([x, y, 1, 0, 3.2 * q, C.gold, "knot"]);
  return out;
}
/** The day in satin stitch, the week, and one clock for each moment of the party. */
export const date: SceneBuilder = (W, h, { facts, copy, enter, full }) => {
  const { v, u, tall } = frame(W, h), exit = v ? 0.14 : 0.2, G: StitchGroup[] = [], T: TextMap = {}, { month, moments } = facts, day = String(facts.day);
  const size = v ? Math.min((W * 80) / measure(day, 100, SCRIPT), h * 0.4) : h * 0.62, width = measure(day, size, SCRIPT), x = v ? (W - width) / 2 - W * 0.02 : W * 0.07, y = v ? h * (0.43 - 0.02 * tall) : h * 0.66;
  G.push({ a: 0, b: 0.5, needle: true, p: satin(day, x, y, size, SCRIPT, { color: C.sky, color2: C.blue, step: (1.6 * size) / 260, w: (2.15 * size) / 260, max: size * 0.085, angle: -0.36 }) });
  const monthSize = v ? (W * 64) / measure(month, 100, SCRIPT) : Math.min(h * 0.17, (W * 32) / measure(month, 100, SCRIPT));
  G.push({ a: 0.3, b: 0.68, p: satin(month, v ? W * 0.92 - measure(month, monthSize, SCRIPT) : x + width * 0.4, y + monthSize * (v ? 0.74 : 0.55), monthSize, SCRIPT, { color2: C.wine, step: 1.45, w: 1.9, max: 14 }) });
  const k = size / 330, green = vine([[x + width * 0.02, y + size * 0.06], [x + width * 0.1, y - size * 0.2], [x - width * 0.02, y - size * 0.46], [x + width * 0.12, y - size * 0.72]], k * 1.35, 31, false);
  G.push({ a: 0.34, b: 0.6, p: [...green.stem, ...green.leaves] });
  G.push({ a: 0.5, b: 0.75, p: [
    ...flower(x + width * 0.06, y - size * 0.06, 40 * k, { c0: C.red, c1: C.blush, s: 9, w: 1.6 * k }), ...flower(x + width * 0.02, y - size * 0.42, 27 * k, { c0: C.gold, c1: cream, cc: C.honey, s: 4, w: 1.5 * k }),
    ...rose(x + width * 0.13, y - size * 0.76, 19 * k, { w: 2.8 * k }),
  ] });
  const weekX = v ? W * 0.1 : W * 0.6, weekWidth = v ? W * 0.8 : W * 0.33, weekY = v ? h * (0.64 - 0.02 * tall) : h * 0.3, week: Stitch[] = [];
  ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"].forEach((text, i) => {
    const X = weekX + (weekWidth * i) / 6, today = i === facts.weekIndex, q = 4 * u;
    T[`week${i}`] = { x: X, y: weekY + 20 * u, s: (v ? 16 : 20) * u, f: SANS, c: today ? C.red : C.blue, align: "center", lines: [text], label: true };
    week.push(...(today ? flower(X, weekY, 17 * u, { c0: C.red, s: 3, w: 1.3 }) : [[X - q, weekY + q, X + q, weekY - q, 2.4, C.sky], [X - q, weekY - q, X + q, weekY + q, 2.4, C.sky]] as Stitch[]));
  });
  G.push({ a: 0.58, b: 0.8, p: week });
  const alone = moments.length === 1, three = moments.length > 2;
  moments.forEach(({ time }, i) => {
    const hour = `hour${i}`, label = `moment${i}`;
    if (alone) {
      const r = (v ? 47 : 78) * u, cx = v ? W * 0.235 : W * 0.655, cy = v ? h * 0.845 : h * 0.54, left = cx + r + (v ? 20 : 30) * u;
      G.push({ a: 0.68, b: 0.95, needle: true, p: clockFace(cx, cy, r, time) });
      T[hour] = { x: left, y: cy - (v ? 33 : 50) * u, s: (v ? 32 : 50) * u, f: SERIF, c: C.deepBlue, lines: [copy[hour]] };
      T[label] = { x: left, y: cy + (v ? 7 : 14) * u, s: (v ? 18.5 : 22) * u, f: SANS, c: C.blue, lines: [copy[label]] };
      return;
    }
    const r = v ? Math.min((three ? 36 : 42) * (1 + 0.2 * tall) * u, (h * 0.235 - (three ? 62 : 70) * u) / 2) : 58 * u, cx = v ? W * (three ? 0.19 + 0.31 * i : 0.29 + 0.42 * i) : W * (0.645 + (0.23 * i) / (moments.length - 1)), cy = v ? h * 0.765 + r : h * 0.54;
    G.push({ a: 0.64 + 0.1 * i, b: 0.78 + (0.22 * (i + 1)) / moments.length, needle: true, p: clockFace(cx, cy, r, time) });
    T[hour] = { x: cx, y: cy + r + 7 * u, s: (v ? (three ? 19 : 23) : 30) * u, f: SERIF, c: C.deepBlue, align: "center", lines: [copy[hour]] };
    T[label] = { x: cx, y: cy + r + (v ? (three ? 31 : 37) : 46) * u, s: (v ? 17 : 20) * u, f: SANS, c: C.blue, align: "center", lines: [copy[label]] };
  });
  G.push({ a: 0.1, b: 1, p: redThread(v
    ? [[W * enter, 0], [W * (enter < 0.5 ? 0.6 : 0.88), h * 0.018], [W * 0.945, h * 0.055], [W * 0.965, h * 0.16], [W * 0.955, h * 0.36], [W * 0.97, h * 0.56], [W * 0.93, h * 0.72], [W * 0.6, h * 0.735], [W * 0.22, h * 0.745], [W * 0.035, h * 0.79], [W * 0.025, h * 0.93], [W * exit, full]]
    : [[W * enter, 0], [W * 0.94, h * 0.1], [W * 0.955, h * 0.5], [W * 0.9, h * 0.86], [W * 0.6, h * 0.9], [W * 0.3, h * 0.88], [W * exit, full]]) });
  T.title = { x: v ? W * 0.085 : x, y: v ? Math.max(h * 0.035, y - size * 0.8 - 62 * u) : h * 0.07, s: (v ? 30 : 44) * u, f: SERIF, c: C.deepBlue, lines: [copy.title] };
  return { ground: C.cloth, G, T, exit };
};

/** An illustrative embroidered neighborhood; the real map is the link. */
export const map: SceneBuilder = (W, h, { copy, enter, full }) => {
  const { v, u, tx } = frame(W, h), exit = v ? 0.82 : 0.3, G: StitchGroup[] = [], T: TextMap = {}, linked = Boolean(copy.link);
  const end = stackText(T, tx, v ? h * 0.055 : h * 0.2, v ? W * 0.8 : W * 0.38, [
    { k: "title", t: copy.title, s: (v ? 40 : 66) * u, f: SERIF, c: C.white, leading: 1.12, height: (v ? 92 : 220) * u }, { k: "when", t: copy.when, s: (v ? 20 : 27) * u, f: SERIF, c: C.blush, before: 6 * u, height: 60 * u },
    { k: "address", t: copy.address, s: (v ? 18.5 : 23) * u, f: SANS, c: C.mist, leading: 1.35, before: 8 * u, height: 72 * u },
  ]);
  const py = v ? Math.max(h * 0.235, end + 24 * u) : h * 0.1, ph = v ? Math.min(h * (linked ? 0.985 : 0.96) - (linked ? 92 : 40) * u - py, W * 1.24) : h * 0.8, pw = v ? W * 0.86 : Math.min(h * 0.92, W * 0.44), px = v ? W * 0.07 : W * 0.5, k = pw / 336;
  const Q = (a: number, b: number): Point => [px + a * pw, py + b * ph], path = (...points: Point[]) => points.map((p) => Q(...p));
  const river: Stitch[] = [], bank = curve(path([-0.02, 0.8], [0.2, 0.72], [0.42, 0.8], [0.66, 0.7], [0.86, 0.77], [1.02, 0.69]), 26);
  for (let i = 1; i < bank.length - 1; i++) for (let j = -3; j <= 3; j++) if ((i + j) % 2 === 0) {
    const [x, y] = bank[i], at = y + (j + (i % 2 ? 0.5 : 0)) * 3.6 * k;
    river.push([x - 4 * k, at, x + 5 * k, at + bank[i + 1][1] - y, 2 * k, j % 2 ? C.sky : "#b9dbf2"]);
  }
  G.push({ a: 0.04, b: 0.4, p: river });
  const streets: Point[][] = [
    [[0, 0.16], [0.3, 0.2], [0.62, 0.13], [1, 0.18]], [[0, 0.4], [0.25, 0.43], [0.6, 0.4], [1, 0.46]], [[0, 0.6], [0.35, 0.63], [0.7, 0.56], [1, 0.6]], [[0.16, 0], [0.19, 0.3], [0.15, 0.66]], [[0.42, 0], [0.4, 0.3], [0.45, 0.74]],
    [[0.71, 0], [0.74, 0.3], [0.7, 0.64]], [[0.3, 1], [0.33, 0.86]], [[0.74, 1], [0.72, 0.82]], [[0, 0.93], [0.4, 0.95], [1, 0.9]],
  ];
  G.push({ a: 0.08, b: 0.5, p: streets.flatMap((street) => along(curve(path(...street)), { length: 7 * k, gap: 3.4 * k, w: 1.9 * k, color: C.blue })) });
  const r = random(12), trees = path([0.51, 0.24], [0.58, 0.3], [0.64, 0.23], [0.52, 0.33], [0.62, 0.345]).flatMap(([x, y], i) => rose(x, y, (8 + r() * 5) * k, { c0: C.leaf, c1: C.lightLeaf, w: 2.3 * k, s: 50 + i }));
  const house = (a: number, b: number, size: number, color: string): Stitch[] => {
    const [x, y] = Q(a, b), q = size * k;
    return [...along([[x - q, y], [x - q, y - q * 1.1], [x, y - q * 1.9], [x + q, y - q * 1.1], [x + q, y], [x - q, y]], { length: 5 * k, gap: 0, w: 1.7 * k, color }), [x, y, x, y - q * 0.6, 2.4 * k, color]];
  };
  G.push({ a: 0.3, b: 0.6, p: [...trees, ...house(0.27, 0.345, 8, C.gold), ...house(0.08, 0.33, 7, C.pink), ...house(0.88, 0.37, 8, C.gold), ...house(0.55, 0.54, 7, C.pink), ...house(0.28, 0.565, 7, C.sky), ...house(0.87, 0.12, 7, C.sky)] });
  const route = path([0.05, 0.99], [0.1, 0.955], [0.31, 0.945], [0.325, 0.84], [0.42, 0.73], [0.435, 0.615], [0.7, 0.565], [0.735, 0.43], [0.745, 0.3], [0.8, 0.17]), [ex, ey] = route[route.length - 1];
  G.push({ a: 0.42, b: 0.86, needle: true, p: along(curve(route, 10), { length: 10 * k, gap: 3 * k, w: 4 * k }) });
  G.push({ a: 0.82, b: 1, p: [...leaf(ex, ey, 0.5, 34 * k, 9 * k, { w: 1.5 * k }), ...leaf(ex, ey, 2.5, 32 * k, 9 * k, { w: 1.5 * k }), ...flower(ex, ey, 29 * k, { c0: C.red, s: 5, w: 1.5 * k })] });
  G.push({ a: 0, b: 0.3, p: redThread(v ? [[W * enter, 0], [W * 0.35, h * 0.024], [W * 0.05, h * 0.06], [W * 0.035, h * 0.16], [W * 0.035, py + ph * 0.6], [px - 4 * u, py + ph * 0.97], route[0]] : [[W * enter, 0], [W * 0.16, h * 0.06], [W * 0.42, h * 0.1], [W * 0.47, h * 0.4], [px - 12, py + ph * 0.9], route[0]]) });
  G.push({ a: 0.9, b: 1, p: redThread(v ? [[px + pw * 0.99, py + ph * 0.16], [W * 0.965, py + ph * 0.3], [W * 0.965, h * 0.85], [W * 0.9, h * 0.95], [W * exit, full]] : [[px, py + ph * 0.97], [W * 0.42, h * 0.9], [W * exit, full]]) });
  T.caption = { x: px + pw, y: py + ph + 12 * u, s: 15 * u, f: SANS, c: C.mist, align: "right", lines: ["Mapa ilustrativo"], label: true };
  if (linked) T.link = { x: tx, y: v ? py + ph + 24 * u : end + 34 * u, s: (v ? 19 : 22) * u, f: SANS, c: C.deepBlue, box: [(v ? 172 : 210) * u, (v ? 54 : 62) * u], bg: C.cloth, lines: [copy.link] };
  return {
    ground: C.blue, G, T, exit,
    before: (c) => { // a cotton patch with frayed edges
      const fray = random(5);
      c.save(); c.shadowColor = "rgba(1,12,28,.55)"; c.shadowBlur = 26; c.shadowOffsetY = 14; c.fillStyle = C.cloth; c.fillRect(px, py, pw, ph); c.restore(); c.lineCap = "butt"; c.lineWidth = 0.8;
      for (const [side, dx, dy] of [[pw, 0, -1], [pw, 0, 1], [ph, -1, 0], [ph, 1, 0]]) for (let i = 0; i < side / 1.5; i++) {
        const t = fray(), x = dx ? px + (dx > 0 ? pw : 0) : px + t * pw, y = dy ? py + (dy > 0 ? ph : 0) : py + t * ph, length = 3 + fray() * 6;
        c.strokeStyle = fray() > 0.5 ? "#ffffff" : "#d5dfe6"; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx * length + (fray() - 0.5) * 3, y + dy * length + (fray() - 0.5) * 3); c.stroke();
      }
      c.save(); c.beginPath(); c.rect(px, py, pw, ph); c.clip(); drawCloth(c, W, h, C.cloth); drawFolds(c, W, h, 0.8, true); c.restore();
    },
  };
};

/** The guest's name is sewn as they answer. Without an RSVP channel it closes with the quinceañera's own name. */
export const rsvp: SceneBuilder = (W, h, { facts, copy, enter, full }) => {
  const { v, u } = frame(W, h), G: StitchGroup[] = [], cx = W * 0.5, title = facts.rsvp ? "¿Vienes?" : "Te espero", novi = facts.rsvp === "novi";
  // The signature goes under everything else.
  const base = h - (facts.signed ? SIGNATURE_ROOM : 0);
  const size = v ? (W * 74) / measure(title, 100, SCRIPT) : h * 0.2, width = measure(title, size, SCRIPT), y1 = v ? h * 0.19 : h * 0.24, plate = v ? W * 0.84 : W * 0.44, q = plate / 2;
  G.push({ a: 0.05, b: 0.6, needle: true, p: satin(title, cx - width / 2, y1, size, SCRIPT, { color: "#ffffff", step: 1.45, w: 2.1, max: 30, angle: -0.5 }) });
  G.push({ a: 0, b: 0.3, p: redThread([[W * enter, 0], [cx + 14, h * 0.03], [cx - width * 0.55, h * 0.06], [cx - width * 0.6, y1 + 10], [cx - width * 0.3, y1 + size * 0.34], [cx + width * 0.2, y1 + size * 0.28], [cx + width * 0.52, y1 + size * 0.36]]) });
  const k = v ? u : u * 1.2, field = v ? W * 0.84 : W * 0.3, under = y1 + size * (v ? 0.45 : 0.39);
  // the name keeps clear of the lines above it and of the answers below, also on a short phone
  // Kept by Novi, the answer is over the cloth, and the name is sewn under it when there is room.
  const answered = under + 300 * u, room = base - (copy.footer ? 44 * u : 0) - answered, sewn = novi && v && facts.noviScene;
  const ny = sewn ? answered + room / 2 + 10 * u : v ? Math.max(h * 0.455, under + 140 * u) : h * 0.54, fy = v ? Math.max(h * 0.555, ny + 64 * u) : h * 0.665, squash = h < 720 ? 0.8 : 1;
  const bowX = v ? cx : W * 0.17, below = copy.footer ? base - 44 * u : facts.signed ? base : full, bowY = sewn ? answered + room / 2 : v ? Math.max(fy + 214 * u, Math.min(h * 0.875, below - 74 * k * squash)) : h * 0.66;
  const ribbon = (...points: Point[]) => along(curve(points.map(([a, b]) => [bowX + a * k, bowY + b * k * squash]), 16), { length: 8, gap: 0, w: 4.2 * k });
  const bow = [
    ...ribbon([0, 0], [-34, -34], [-78, -36], [-84, -4], [-46, 12], [0, 0]), ...ribbon([0, 0], [34, -34], [78, -36], [84, -4], [46, 12], [0, 0]),
    ...ribbon([0, 0], [-20, 28], [-58, 44], [-80, 72]), ...ribbon([0, 0], [20, 28], [56, 42], [84, 68]), ...rose(bowX, bowY, 10 * k, { c1: C.red, w: 3 * k }),
  ];
  const left = vine([[cx - q * 0.98, ny + 40 * k], [cx - q * 1.02, ny - 10 * k], [cx - q * 0.8, ny - 58 * k], [cx - q * 0.3, ny - 74 * k]], k, 44), right = vine([[cx + q * 0.98, ny - 40 * k], [cx + q * 1.02, ny + 10 * k], [cx + q * 0.8, ny + 44 * k], [cx + q * 0.3, ny + 56 * k]], k, 45), r = random(14);
  const wreath = [
    ...left.stem, ...right.stem, ...left.leaves, ...right.leaves, ...flower(cx - q * 0.93, ny - 34 * k, 30 * k, { s: 4, w: 1.5 * k }), ...flower(cx + q * 0.92, ny + 30 * k, 32 * k, { c0: C.red, c1: C.blush, s: 7, w: 1.5 * k }),
    ...daisy(cx - q * 0.52, ny - 72 * k, 15 * k), ...daisy(cx + q * 0.5, ny + 56 * k, 15 * k), ...rose(cx - q, ny + 14 * k, 14 * k, { c0: C.gold, c1: cream, w: 2.6 * k }), ...rose(cx + q, ny - 14 * k, 14 * k, { c0: C.gold, c1: cream, w: 2.6 * k }),
    ...knots(cx - q * 0.25, ny - 76 * k, 7, 11 * k, C.pink, r, 2.3 * k), ...knots(cx + q * 0.22, ny + 58 * k, 7, 11 * k, C.pink, r, 2.3 * k),
  ];
  const name = (text: string) => {
    const { lines, size: letters } = fitName(text, plate * 0.74, (v ? 82 : 110) * u, (v ? 84 : 112) * u, SCRIPT);
    return lines.flatMap((line, i) => satin(line, cx - measure(line, letters, SCRIPT) / 2, ny + letters * ((lines.length > 1 ? 0.2 : 0.28) + (i - (lines.length - 1) / 2) * 0.94), letters, SCRIPT, { color: C.pink, color2: C.blush, step: 1.45, w: 1.95, max: 14 }));
  };
  const T: TextMap = {}, text = (v ? 18.5 : 22) * u, line = { x: cx, s: text, f: SANS, c: C.mist, align: "center" as const };
  if (copy.deadline) T.deadline = { ...line, y: under, lines: [copy.deadline] };
  if (copy.footer) T.footer = { x: cx, y: base - 36 * u, s: 16.5 * u, f: SANS, c: C.mist, align: "center", lines: copy.footer.split("\n").slice(-1) };
  if (novi) {
    const top = v ? under : h * 0.4;
    T.novi = { ...line, y: top, c: C.white, box: [v ? W * 0.84 : W * 0.46, base - top - (copy.footer ? 44 : 12) * u], lines: [] };
    if (!v && !facts.noviScene) G.push({ a: 0.6, b: 1, p: bow });
    if (!facts.noviScene) return { ground: C.deepBlue, G, T, exit: 0.5 };
    const named = v && room > 160 * u, party = !v ? bow : named ? wreath : room > 130 * u * squash ? bow : [];
    return { ground: C.deepBlue, G, T, exit: 0.5, reply: { name: (text) => (named ? name(text) : []), party } };
  }
  if (!facts.rsvp) {
    G.push({ a: 0.4, b: 0.8, p: wreath }, { a: 0.5, b: 0.95, needle: true, p: name(facts.name) }, { a: 0.8, b: 1, p: bow });
    return { ground: C.deepBlue, G, T, exit: 0.5 };
  }
  G.push({ a: 0.7, b: 1, p: along([[cx - q, ny + 48 * k], [cx + q, ny + 48 * k]], { length: 7, gap: 5, w: 1.6, color: "#5d86b0" }) });
  T.status = { ...line, y: under + (copy.deadline ? 26 * u : 0), box: [v ? W * 0.86 : W * 0.6, 0], lines: [] };
  T.field = { ...line, y: fy, s: 19 * u, c: C.white, box: [field, 54 * u], lines: [] };
  T.yes = { ...line, y: fy + 66 * u, s: 19 * u, c: C.deepBlue, bg: C.cloth, box: [field, 56 * u], lines: [] };
  T.no = { ...line, y: fy + 132 * u, s: 18 * u, c: C.white, box: [field, 48 * u], lines: [] };
  return { ground: C.deepBlue, G, T, exit: 0.5, reply: { name, party: bowY + 72 * k * squash < below ? [...wreath, ...bow] : wreath } };
};
