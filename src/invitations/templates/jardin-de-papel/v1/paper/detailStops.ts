import { capitalize } from "@/invitations/kit/scenes/facts";
import type { Reply } from "@/invitations/kit/scenes/stage";
import { SIGNATURE_ROOM } from "@/invitations/kit/signature/signature";
import { LETTER } from "../copy";
import { GARMENT, garment, OUTFITS } from "./clothes";
import { pieces, type Drawing, type StopContext } from "./journey";
import { bodyRow, buttonRow } from "./layout";
import { BODY, card, clamp, CREAM, cut, ease, flower, lerp, mist, mix, part, place, random, rosette, TAU, widthOf, write, type Ink, type Point } from "./material";
import { airOf } from "./stops";
import { bus, chapel, meadow, tree } from "./scenery";

type Build = (context: StopContext) => Drawing;

/** Texts above a paper theater and its button below; side by side on a wide screen. `draw` uses the theater's own size. */
function place3d({ H, tall, u, cx, cy, texts }: StopContext, rows: Parameters<StopContext["texts"]["stack"]>[1], color: string, draw: (c: Ink, t: number) => void): Drawing {
  const column = (tall ? 350 : 460) * u, info = texts.stack(column, tall ? rows : [...rows, buttonRow(tall, u, color)]), button = tall ? texts.stack(column, [buttonRow(tall, u, color)]) : null, gap = (tall ? 20 : 0) * u, foot = button?.height ? button.height + gap : 0;
  const k = tall ? clamp((H * 0.94 - info.height - foot - gap) / 344, 0.24, u) : u * 1.32, high = 344 * k, top = tall ? cy - (info.height + foot + gap + high) / 2 : cy - info.height / 2;
  info.place(tall ? cx : cx - 300 * u, top); button?.place(cx, top + info.height + gap + high + gap);
  return { draw(c, t) { c.save(); c.translate(tall ? cx : cx + 280 * u, tall ? top + info.height + gap + 168 * k : cy); c.scale(k, k); draw(c, t); c.restore(); } };
}

/** A pop-up chapel whose bell swings. */
export const ceremony: Build = (context) => {
  const { tall, u, theme } = context, { flowers, roses, leaves } = pieces(), greens = leaves(theme);
  return place3d(context, [
    { key: "title", size: (tall ? 38 : 54) * u, color: theme.title, leading: 1.08 }, { key: "when", size: (tall ? 23 : 29) * u, color: theme.strong, leading: 1.25, before: 4 * u }, { key: "place", size: (tall ? 21 : 26) * u, color: theme.title, leading: 1.2, before: 2 * u, height: 80 * u, min: 16 }, bodyRow("address", (tall ? 17 : 20) * u, theme.soft, { before: 4 * u, height: 72 * u }),
  ], "#a3124a", (c, t) => {
    meadow(c, () => {
      c.fillStyle = CREAM; c.beginPath(); c.moveTo(-13, 86); c.quadraticCurveTo(-6, 126, -46, 180); c.lineTo(36, 180); c.quadraticCurveTo(4, 126, 13, 86); c.fill();
      c.strokeStyle = "rgba(30,90,80,.16)"; c.lineWidth = 2; c.stroke();
    }, { sky: "#fbe3ec", far: "#a8d8b6", near: "#cdebc4" });
    tree(c, -112, 40, 17, "#3b9a80", t, 0.1); tree(c, 118, 34, 15, "#6fb98a", t, 0.14); tree(c, -146, 74, 13, "#6fb98a", t, 0.2);
    chapel(c, 0, 88, t, 0.16);
    tree(c, 104, 104, 18, "#4aa583", t, 0.26); tree(c, 148, 126, 12, "#3b9a80", t, 0.3);
    const bloom = part(t, 0.5, 0.75); place(c, greens[0], -74, 104, 0.34 * bloom, -1.9, 0.1); place(c, flowers.pink, -82, 98, 0.42 * bloom, (1 - bloom) * -2); place(c, flowers.white, -58, 116, 0.32 * bloom, 1); place(c, flowers.cream, 72, 116, 0.3 * bloom, 0.4); place(c, roses[1], 52, 124, 0.28 * bloom, 1);
    place(c, flowers.orange, 168, -160, 0.62, 0.3); place(c, roses[0], 132, -172, 0.5, 1); place(c, flowers.lilac, -170, 168, 0.62, 0.8); place(c, roses[2], -134, 178, 0.46, 2);
  });
};

/** The bus crosses a landscape and stops where everyone meets. */
export const transport: Build = (context) => {
  const { H, tall, u, theme } = context, { flowers, roses } = pieces();
  return place3d(context, [
    { key: "title", size: (tall ? 36 : 52) * u, color: theme.title, leading: 1.08 }, { key: "when", size: (tall ? 21 : 27) * u, color: theme.strong, leading: 1.25, before: 4 * u, height: 58 * u }, { key: "place", size: (tall ? 20 : 25) * u, color: theme.title, leading: 1.2, before: 2 * u, height: 76 * u, min: 16 },
    bodyRow("address", (tall ? 17 : 20) * u, theme.soft, { before: 4 * u, height: 72 * u }), bodyRow("text", (tall ? 17 : 20) * u, theme.soft, { before: 4 * u, height: H * 0.42 }),
  ], "#174f7a", (c, t) => {
    const go = 1 - (1 - clamp((t - 0.08) / 0.7)) ** 2, x = lerp(-280, -14, go);
    meadow(c, () => {
      c.fillStyle = "#8fcf95"; c.beginPath(); c.moveTo(-180, 8); c.quadraticCurveTo(-90, -34, 0, 0); c.quadraticCurveTo(90, 30, 180, -10); c.lineTo(180, 180); c.lineTo(-180, 180); c.fill();
      tree(c, -120, 22, 15, "#3b9a80", t, 0.04); tree(c, -40, 14, 12, "#6fb98a", t, 0.08); tree(c, 60, 30, 14, "#3b9a80", t, 0.12);
      c.fillStyle = "#6b5b84"; c.fillRect(-180, 84, 360, 44); c.fillStyle = "rgba(255,255,255,.16)"; c.fillRect(-180, 84, 360, 3); c.fillStyle = "#ffe9b8"; for (let i = 0; i < 9; i++) c.fillRect(-172 + i * 42, 104, 22, 4);
      c.fillStyle = "#c3e4a8"; c.beginPath(); c.moveTo(-180, 128); c.quadraticCurveTo(0, 118, 180, 130); c.lineTo(180, 180); c.lineTo(-180, 180); c.fill();
      // The stop: a post with a flower.
      c.fillStyle = "#8a5a3c"; c.fillRect(119, 22, 4, 64); const bloom = part(t, 0.55, 0.85); place(c, flowers.pink, 121, 18, 0.3 + 0.16 * bloom, bloom);
      bus(c, x, 96, x / 14);
      tree(c, -146, 160, 14, "#4aa583", t, 0.16); tree(c, 146, 164, 13, "#6fb98a", t, 0.2);
    });
    place(c, flowers.cream, -168, -160, 0.62, 0.3); place(c, roses[1], -132, -172, 0.5, 1); place(c, flowers.white, 170, 168, 0.62, 0.8); place(c, roses[0], 134, 178, 0.46, 2);
  });
};

/** Folded clothes that hang from a string and open like fans. */
export const dress: Build = ({ facts, W, H, tall, u, cx, cy, theme, texts }) => {
  const garden = pieces(), { flowers, roses, leaves } = garden, greens = leaves({ ...theme, leaves: ["#2b8f74", "#8fcf95", "#5bb28d"] }), outfits = OUTFITS[facts.dress!.code], n = outfits.length, reserved = new Set(facts.colors?.known.map(({ name }) => name)), clothes = outfits.map((name) => garment(name, garden, reserved));
  const info = texts.stack((tall ? 340 : 440) * u, [{ key: "title", size: (tall ? 38 : 54) * u, color: theme.title, leading: 1.08, height: 150 * u }, bodyRow("text", (tall ? 18 : 21) * u, theme.soft, { before: 8 * u, height: H * 0.28 })]);
  const room = tall ? H * 0.92 - info.height - 56 * u : H * 0.72, k = Math.min(room / GARMENT.h, ((tall ? W * 0.92 : 560 * u) / n) / (GARMENT.w + 8), 1.75 * u), high = GARMENT.h * k, top = tall ? cy - (info.height + 56 * u + high) / 2 : cy - info.height / 2;
  info.place(tall ? cx : cx - 300 * u, top);
  const middle = tall ? cx : cx + 270 * u, line = tall ? top + info.height + 44 * u : cy - high / 2, step = (GARMENT.w + 8) * k, half = Math.max((step * n) / 2 + 20 * u, tall ? W * 0.56 : 0);
  const sag = (x: number) => line - 12 * u + (1 - ((x - middle) / half) ** 2) * 14 * u;
  return { draw(c, t) {
    c.strokeStyle = "#8a4a2c"; c.lineWidth = 2.4 * u; c.beginPath(); for (let i = 0; i <= 24; i++) { const x = middle - half + (half * i) / 12; c.lineTo(x, sag(x)); } c.stroke();
    if (!tall) for (const side of [-1, 1]) { place(c, greens[0], middle + side * half, sag(middle + half), u * 0.7, side > 0 ? 2.6 : 0.5, 0.1); place(c, side > 0 ? flowers.cream : flowers.white, middle + side * half, sag(middle + half), u * 0.62, 1); }
    clothes.forEach((piece, i) => {
      const x = middle + (i - (n - 1) / 2) * step, open = part(t, 0.04 + i * 0.14, 0.5 + i * 0.14), sway = Math.sin(t * 9 + i) * 0.05 * (1.2 - t);
      c.save(); c.translate(x, sag(x)); c.rotate(sway); c.save(); c.scale(0.12 + 0.88 * open, 1); place(c, piece, 0, 0, k, 0, 0.5, 0); c.restore();
      for (const side of [-1, 1]) { c.fillStyle = "#e8b04a"; c.beginPath(); c.roundRect((side * 15 - 2.6) * k, -7 * k, 5.2 * k, 17 * k, 1.6 * k); c.fill(); c.fillStyle = "rgba(90,40,0,.28)"; c.fillRect((side * 15 - 2.6) * k, 0, 5.2 * k, 1.5 * k); }
      c.restore();
    });
    const bloom = part(t, 0.4, 0.7); if (tall) { place(c, flowers.orange, cx - W * 0.46, line + high, u * 0.8 * bloom, 0.3); place(c, roses[2], cx - W * 0.33, line + high + 20 * u, u * 0.6 * bloom, 1); place(c, flowers.cream, cx + W * 0.46, line + high + 4 * u, u * 0.8 * bloom, 1); }
  } };
};

/** One paper flower for each reserved color, with its name. */
export const colors: Build = ({ facts, W, H, tall, u, cx, cy, theme, texts }) => {
  const { leaves } = pieces(), greens = leaves(theme), { known } = facts.colors!, n = known.length;
  const info = texts.stack((tall ? 340 : 440) * u, [{ key: "title", size: (tall ? 36 : 54) * u, color: theme.title, leading: 1.08, height: 130 * u }, { key: "written", size: (tall ? 25 : 30) * u, color: theme.strong, leading: 1.2, before: 8 * u, height: 130 * u, min: 16 }, bodyRow("text", (tall ? 18 : 21) * u, theme.soft, { before: 8 * u })]);
  const columns = Math.max(1, tall ? (n <= 2 ? n : n === 4 ? 2 : 3) : Math.min(n, n > 4 ? Math.ceil(n / 2) : 2)), rows = Math.ceil(n / columns), wide = tall ? W * 0.92 : 560 * u, cell = wide / columns, room = tall ? H * 0.92 - info.height - 24 * u : H * 0.86, high = rows ? Math.min(room / rows, cell * 1.16, 220 * u) : 0, r = Math.max(10, Math.min(cell * 0.4, (high - 40 * u) * 0.5));
  const total = info.height + (n ? 24 * u : 0) + (tall ? high * rows : 0), top = tall ? cy - total / 2 : cy - info.height / 2;
  info.place(tall ? cx : cx - 300 * u, top);
  const middle = tall ? cx : cx + 270 * u, start = tall ? top + info.height + 24 * u : cy - (high * rows) / 2;
  const blooms = known.map(({ name, hex }, i) => {
    const row = Math.floor(i / columns), inRow = row === rows - 1 ? n - row * columns : columns, dark = parseInt(hex.slice(3, 5), 16) < 70 && name === "negro";
    return { name: capitalize(name), x: middle + ((i % columns) - (inRow - 1) / 2) * cell, y: start + high * row + r + 4 * u, piece: flower(74, [mix(hex, "#3a0a30", name === "blanco" ? 0.06 : 0.12), hex, mix(hex, "#ffffff", dark ? 0.16 : 0.3)], { seed: i + 2, layers: i % 2 ? [8, 7, 5] : [9, 8, 6], center: name === "dorado" ? "#b8175a" : "#ffc53d" }) };
  });
  return { draw(c, t) {
    blooms.forEach(({ name, x, y, piece }, i) => {
      const from = 0.02 + (i * 0.4) / n, bloom = part(t, from, from + 0.35), size = (r / 85) * bloom;
      place(c, greens[2], x, y, size * 0.72, 0.6 + i, 0.05); place(c, greens[2], x, y, size * 0.72, 2.7 + i, 0.05); place(c, piece, x, y, size, (1 - bloom) * -2);
      c.save(); c.globalAlpha *= part(t, from + 0.2, from + 0.35); mist(c, x, y + r + 17 * u, Math.min(cell * 0.94, widthOf(name, 21 * u)), 22 * u, airOf(theme)); write(c, name, x, y + r + 24 * u, 21 * u, theme.title, { width: cell * 0.94 }); c.restore();
    });
  } };
};

/** A letter that folds into an envelope, or a box that closes with a rosette. */
export const gifts: Build = ({ facts, W, H, tall, u, cx, cy, theme, texts }) => {
  const { flowers, envelopes, leaves } = pieces(), greens = leaves({ ...theme, leaves: ["#7d58b5", "#a884d6", "#6a49a5"] }), { mode } = facts.gifts!, letter = mode === "cash_envelopes" || mode === "transfer", rain = mode === "cash_envelopes";
  const title = texts.stack((tall ? 356 : 460) * u, [{ key: "title", size: (tall ? 40 : 54) * u, color: theme.title, leading: 1.06, height: 120 * u }]), body = texts.stack((tall ? 330 : 460) * u, [bodyRow("text", (tall ? 18 : 21) * u, theme.soft, { height: H * 0.52 })]);
  const w = Math.min(236 * u, (H * 0.92 - title.height - body.height) * (letter ? 0.72 : 0.6)) * (tall ? 1 : 1.35), h = w * (letter ? 0.7 : 0.86), air = tall ? Math.min(92 * u, (H * 0.94 - title.height - body.height - h) / 2) : 0, top = tall ? cy - (title.height + body.height + h + 2 * air) / 2 : cy - (title.height + body.height + 16 * u) / 2, mx = tall ? cx : cx + 270 * u, my = tall ? top + title.height + air + h / 2 : cy;
  title.place(tall ? cx : cx - 300 * u, top); body.place(tall ? cx : cx - 300 * u, tall ? my + h / 2 + air : top + title.height + 16 * u);
  const next = random(6), falling = Array.from({ length: rain ? 14 : 0 }, (_, i) => {
    const side = i % 2 ? 1 : -1, column = tall ? 0.36 + next() * 0.16 : 0.27 + next() * 0.2, row = i / 14;
    return { piece: envelopes[i % 5], x: cx + side * W * column, y: tall ? lerp(top + title.height, my + h / 2 + air * 0.6, row) + (next() - 0.5) * 30 * u : lerp(-20, H * 0.94, row), size: u * (0.5 + next() * 0.36), turn: (next() - 0.5) * 1.1, wait: row * 0.2 };
  });
  const flap = (c: Ink, k: number, points: Point[], [inside, outside]: [string, string], axis: 0 | 1) => {
    const turn = Math.cos(k * Math.PI), fold = (point: Point): Point => { const folded: Point = [...point]; folded[axis] = points[0][axis] + (point[axis] - points[0][axis]) * turn; return folded; };
    c.save(); if (k > 0.02 && k < 1) { c.shadowColor = "rgba(60,20,90,.3)"; c.shadowBlur = 14; c.shadowOffsetY = 6; } c.fillStyle = turn < 0 ? outside : inside; c.beginPath(); points.forEach((point) => c.lineTo(...fold(point))); c.closePath(); c.fill(); c.strokeStyle = "rgba(90,58,146,.14)"; c.lineWidth = 1; c.stroke(); c.restore();
  };
  const fold = (c: Ink, t: number) => {
    const a = w / 2, b = h / 2, close = part(t, 0.24, 0.52), sides = part(close, 0, 0.45), low = part(close, 0.25, 0.7), high = part(close, 0.55, 1);
    card(c, -a, -b, w, h, 0);
    flap(c, sides, [[-a, -b], [-a, b], [-a - w * 0.5, 0]], [CREAM, "#f2e6f7"], 0); flap(c, sides, [[a, -b], [a, b], [a + w * 0.5, 0]], [CREAM, "#eee0f5"], 0); flap(c, low, [[-a, b], [a, b], [0, b + h * 0.62]], [CREAM, "#f8eefb"], 1); flap(c, high, [[-a, -b], [a, -b], [0, -b - h * 0.66]], [CREAM, "#ff8db0"], 1);
    if (close < 0.02) { c.fillStyle = CREAM; c.fillRect(-a, -b, w, h); }
    const words = 1 - part(t, 0.2, 0.28); if (words) { c.save(); c.globalAlpha *= words; LETTER.forEach((line, i) => write(c, line, 0, (i - 0.6) * w * 0.135, w * 0.115, "#5a3a92")); c.restore(); }
    const seal = part(t, 0.5, 0.62); place(c, greens[2], 0, h * 0.14, (w / 236) * 0.5 * seal, 0.5, 0.05); place(c, greens[2], 0, h * 0.14, (w / 236) * 0.5 * seal, 2.6, 0.05); place(c, flowers.pink, 0, h * 0.14, (w / 236) * 0.62 * seal, (1 - seal) * -2);
  };
  const box = (c: Ink, t: number) => {
    const a = w / 2, b = h / 2, rise = part(t, 0.02, 0.3), lid = part(t, 0.28, 0.52), bow = part(t, 0.5, 0.85);
    c.save(); c.translate(0, b); c.scale(1, 0.06 + 0.94 * rise); card(c, -a * 0.92, -h * 0.76, w * 0.92, h * 0.76, 3, "#7cc4e8", 0.8); c.fillStyle = "rgba(20,40,120,.08)"; c.fillRect(0, -h * 0.76, a * 0.92, h * 0.76);
    c.fillStyle = "rgba(255,255,255,.55)"; for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) { c.beginPath(); c.arc((-0.76 + i * 0.304 + (row % 2) * 0.152) * a, -h * (0.14 + row * 0.2), w * 0.017, 0, TAU); c.fill(); }
    c.fillStyle = "#e2286a"; c.fillRect(-w * 0.075, -h * 0.76, w * 0.15, h * 0.76); c.restore();
    if (lid) { c.save(); c.globalAlpha *= clamp(lid * 3); c.translate(0, -b + (lid - 1) * h * 0.7); c.rotate((1 - lid) * -0.16); card(c, -a, h * 0.1, w, h * 0.2, 5, "#a9dcf3", 0.5); c.fillStyle = "#ff6697"; c.fillRect(-w * 0.075, h * 0.1, w * 0.15, h * 0.2); c.restore(); }
    c.save(); c.translate(0, -b + h * 0.06); for (const side of [-1, 1]) if (bow) { c.save(); c.rotate(side * 0.5); c.fillStyle = "#c21f5c"; c.beginPath(); c.moveTo(-w * 0.05, 0); c.lineTo(w * 0.05, 0); c.lineTo(w * 0.06, h * 0.32 * bow); c.lineTo(0, h * 0.25 * bow); c.lineTo(-w * 0.06, h * 0.32 * bow); c.fill(); c.restore(); }
    rosette(c, 0, 0, w * 0.2, ["#e2286a", "#ffa9c2"], { folds: 18, open: bow, disc: "#ffcf5a" }); c.restore();
  };
  return { draw(c, t) {
    const drop = (half: number) => falling.forEach(({ piece, x, y, size, turn, wait }, i) => { if (i % 2 !== half) return; const k = clamp((t - 0.5 - wait) / 0.28); if (k) place(c, piece, x, lerp(-60 * u, y, 1 - (1 - k) ** 2.2), size, turn + Math.sin(k * 6 + i) * 0.3 * (1 - k)); });
    drop(0); c.save(); c.translate(mx, my); if (letter) fold(c, t); else box(c, t); c.restore(); drop(1);
  } };
};

/** A sheet with scalloped edges, held by a flower. */
export const note: Build = ({ H, W, tall, u, cx, cy, theme, texts }) => {
  const { flowers, roses, leaves } = pieces(), greens = leaves({ ...theme, leaves: ["#2b8f74", "#8fcf95", "#5bb28d"] }), w = tall ? Math.min(W * 0.84, 330 * u) : 560 * u, pad = (tall ? 26 : 48) * u;
  const text = texts.stack(w - 2 * pad, [{ key: "title", size: (tall ? 28 : 38) * u, color: "#c23a12", leading: 1.12, height: 80 * u }, bodyRow("text", (tall ? 18 : 21) * u, "#5a3a1c", { before: 12 * u, leading: 1.42, height: H * 0.66 })]), h = text.height + 104 * u, x = cx - w / 2, y = cy - h / 2, r = 9 * u;
  text.place(cx, y + 66 * u);
  const sheet = cut(w + 60 * u, h + 60 * u, (c) => {
    c.translate(30 * u, 30 * u); c.shadowColor = "rgba(90,30,0,.36)"; c.shadowBlur = 30; c.shadowOffsetY = 16; c.fillStyle = CREAM; c.beginPath();
    for (const [length, at] of [[w, (d: number): Point => [d, 0]], [w, (d: number): Point => [d, h]], [h, (d: number): Point => [0, d]], [h, (d: number): Point => [w, d]]] as Array<[number, (d: number) => Point]>) { const bumps = Math.round(length / (r * 1.75)); for (let i = 0; i <= bumps; i++) { const [a, b] = at((length * i) / bumps); c.moveTo(a + r, b); c.arc(a, b, r, 0, TAU); } }
    c.rect(0, 0, w, h); c.fill(); c.shadowColor = "transparent"; c.setLineDash([2 * u, 6 * u]); c.lineCap = "round"; c.strokeStyle = "#ff9b6a"; c.lineWidth = 2 * u; c.strokeRect(9 * u, 9 * u, w - 18 * u, h - 18 * u);
  });
  return { draw(c, t) {
    place(c, greens[0], cx - 10 * u, y, u * 0.8, -2.7, 0.1); place(c, greens[1], cx + 10 * u, y, u * 0.8, -0.4, 0.1); place(c, greens[1], x + w * 0.92, y + h * 0.94, u * 0.9, 0.7, 0.1); place(c, greens[0], x + w * 0.08, y + h * 0.94, u * 0.8, 2.5, 0.1);
    place(c, sheet, cx, cy); const bloom = 0.8 + 0.2 * part(t, 0, 0.6);
    place(c, flowers.pink, cx, y - 6 * u, u * 0.86 * bloom, t * 0.5); place(c, roses[2], cx - 62 * u, y - 4 * u, u * 0.5, 1); place(c, roses[0], cx + 62 * u, y - 2 * u, u * 0.5, 2); place(c, flowers.white, x + w - 4 * u, y + h, u * 0.7, 0.4); place(c, flowers.lilac, x + 4 * u, y + h, u * 0.7, 0.9);
  } };
};

/** The two lines most alike, so that no word hangs alone. */
const halves = (name: string) => {
  const words = name.split(" "), cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  return cuts.sort((a, b) => Math.max(...a.map((row) => row.length)) - Math.max(...b.map((row) => row.length)))[0] ?? [name];
};
/** The answer plants a flower with the guest's name. */
export const rsvp: Build = ({ facts, W, H, full, tall, u, cx, cy, still, stage, style, text, texts, signature }) => {
  const { flowers, leaves } = pieces(), greens = leaves({ sheets: ["", "", ""], light: "", leaves: ["#2b8f74", "#8fcf95", "#5bb28d"], flowers: ["pink", "pink", "pink"], title: "", soft: "", strong: "" }), middle = tall ? cx : cx - 220 * u, ink = "#0f4f49", ground = full - (tall || signature ? 24 : 6) * u - (signature ? SIGNATURE_ROOM : 0);
  const field = { w: (tall ? 312 : 340) * u, h: Math.max(48, 52 * u) }, half = { w: (field.w - 12 * u) / 2, h: field.h };
  const head = texts.stack((tall ? 350 : 460) * u, [{ key: "title", size: (tall ? 50 : 66) * u, color: ink, leading: 1.08, height: 90 * u }, bodyRow("deadline", (tall ? 17.5 : 20) * u, "#285e55", { before: 6 * u }), bodyRow("status", (tall ? 17.5 : 20) * u, "#285e55", { before: 3 * u, height: 56 * u })]);
  const input = texts.stack(field.w, [{ key: "field", size: 18 * u, family: BODY, color: ink, button: { ...field, background: "#ffffff" } }]), yes = texts.stack(half.w, [{ key: "yes", size: Math.max(15, 17.5 * u), family: BODY, color: "#ffffff", button: { ...half, background: "#c21f5c" } }]), no = texts.stack(half.w, [{ key: "no", size: Math.max(15, 17.5 * u), family: BODY, color: ink, button: { ...half, background: "rgba(255,255,255,.75)" } }]), footer = texts.stack((tall ? 340 : 460) * u, [bodyRow("footer", 17 * u, "#a3124a", { height: 70 * u })]);
  const top = tall ? H * 0.075 : cy - 210 * u, low = head.place(middle, top) + 14 * u;
  input.place(middle, low); yes.place(middle - (half.w + 12 * u) / 2, low + field.h + 10 * u); no.place(middle + (half.w + 12 * u) / 2, low + field.h + 10 * u);
  const novi = text("novi"), wide = Math.min(W * 0.86, 460 * u);
  if (novi) style(novi, { position: "absolute", left: `${middle - wide / 2}px`, width: `${wide}px`, top: `${low}px`, maxHeight: `${H * 0.5}px`, overflowY: "auto" });
  footer.place(middle, novi ? low + H * 0.36 : input.height ? low + field.h * 2 + 24 * u : low);

  const next = random(3), order = [flowers.orange, flowers.white, flowers.lilac, flowers.cream, flowers.pink], beds = (tall ? [[-172, 150], [-128, 96], [-84, 64], [84, 72], [130, 118], [174, 162]] : [[-560, 250], [-500, 170], [-430, 110], [-100, 90], [440, 130], [510, 190], [580, 260]]).map(([x, height], i) => ({ x: cx + x * u, height: height * u, piece: order[i % 5], size: 0.62 + next() * 0.2 })), blades = Array.from({ length: tall ? 16 : 30 }, () => (next() - 0.5) * 0.9);
  let guest = facts.guest, grown = 0, goal = 0, before = 0;
  const reply = ({ name, coming, settled }: Reply, redraw: () => void) => {
    const again = name !== guest; guest = name; goal = coming ? 1 : 0; if (again || !coming) grown = 0;
    if (still || settled) { grown = goal; redraw(); return; }
    before = 0;
    const grow = (now: number) => { if (!stage.querySelector("canvas")) return; grown = Math.min(goal, grown + (before ? now - before : 0) / 2200); before = now; redraw(); if (grown < goal) requestAnimationFrame(grow); };
    requestAnimationFrame(grow);
  };
  return { reply, draw(c, t) {
    const k = part(t, 0, 0.5);
    beds.forEach(({ x, height, piece, size }, i) => { const h = height * k, odd = i % 2; c.strokeStyle = odd ? "#2b8f74" : "#3f9d7c"; c.lineWidth = 5 * u; c.lineCap = "round"; c.beginPath(); c.moveTo(x, ground); c.quadraticCurveTo(x + (odd ? 14 : -14) * u, ground - h * 0.5, x, ground - h); c.stroke(); place(c, greens[2], x + (odd ? 6 : -6) * u, ground - h * 0.42, u * 0.55 * k, odd ? -0.5 : -2.6, 0.05); place(c, piece, x, ground - h, size * u * k, (1 - k) * -2 + i); });
    if (grown && guest) {
      const stem = part(grown, 0, 0.45), bloom = part(grown, 0.35, 1), under = novi ? low + novi.offsetHeight + 84 * u : low + field.h * 2 + 100 * u, h = (tall ? Math.max(136 * u, Math.min(214 * u, ground - under)) : 300 * u) * stem, x = tall ? cx : W * 0.72;
      c.strokeStyle = "#1a6f60"; c.lineWidth = 6.5 * u; c.lineCap = "round"; c.beginPath(); c.moveTo(x, ground); c.quadraticCurveTo(x - 18 * u, ground - h * 0.5, x, ground - h); c.stroke(); for (const [at, angle] of [[0.3, -0.5], [0.44, -2.6]]) place(c, greens[2], x - 8 * u, ground - h * at, u * 0.7 * stem, angle, 0.05);
      place(c, flowers.pink, x, ground - h, u * 1.2 * bloom, (1 - bloom) * -2.4);
    }
    blades.forEach((angle, i) => place(c, greens[i % 2], cx + (i / (blades.length - 1) - 0.5) * W * 1.15, ground + 14 * u, u * 0.55, -TAU / 4 + angle, 0.05));
    if (grown && guest) {
      const tag = ease((part(grown, 0.35, 1) - 0.5) / 0.5); if (tag) { const room = W * (tall ? 0.7 : 0.3), rows = widthOf(guest, 14 * u) > room ? halves(guest) : [guest], widest = Math.max(...rows.map((row) => widthOf(row, 1))), size = Math.min((rows.length > 1 ? 19 : 25) * u, room / widest), w = Math.max(90 * u, widest * size + 40 * u), high = rows.length > 1 ? 58 * u : 42 * u; c.save(); c.translate(tall ? cx : W * 0.72, ground - (tall ? 92 : 130) * u); c.rotate(-0.05); c.scale(tag, tag); card(c, -w / 2, -high / 2, w, high, 10 * u, CREAM, 0.35); rows.forEach((row, i) => write(c, row, 0, 8.5 * u + (i - (rows.length - 1) / 2) * size * 1.15 - (rows.length - 1) * 2.5 * u, size, "#b01650")); c.restore(); }
    }
  } };
};
