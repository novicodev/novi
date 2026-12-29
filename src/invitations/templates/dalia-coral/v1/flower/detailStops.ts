import { capitalize } from "@/invitations/kit/scenes/facts";
import { SIGNATURE_ROOM } from "@/invitations/kit/signature/signature";
import { GARMENT, garment, OUTFITS } from "./clothes";
import type { Drawing, StopContext } from "./journey";
import { bodyRow, buttonRow, type Row } from "./layout";
import { BODY, clamp, ease, envelope, flower, FULL, lerp, mix, part, petal, random, START, TAU, tintedFlower, write, type Ink } from "./material";

type Build = (context: StopContext) => Drawing;

/** Texts above and their button below on a phone; a column at the left on a computer. Answers the room that is left for the drawing. */
function around({ W, H, tall, u, left, theme, texts }: StopContext, rows: Row[], button = true) {
  const link = buttonRow(tall, u, theme.button), info = texts.stack(tall ? W * 0.85 : W * 0.36, tall || !button ? rows : [...rows, link]), top = tall ? H * 0.055 : (H - info.height) / 2, low = tall && button ? texts.stack(W * 0.85, [link], "center") : null, foot = low?.height ? H * 0.965 - low.height : H * 0.98;
  info.place(left, top); low?.place(W / 2, foot);
  return tall ? { x: W / 2, top: top + info.height + 14 * u, bottom: foot - (low?.height ? 14 * u : 0), w: W * 0.92 } : { x: W * 0.72, top: H * 0.07, bottom: H * 0.93, w: W * 0.5 };
}
const placeRows = ({ tall, u, theme, H }: StopContext, more: Row[] = []): Row[] => [
  { key: "title", size: (tall ? 44 : 68) * u, color: theme.title, leading: 1.06, height: H * 0.2 }, { key: "when", size: (tall ? 25 : 34) * u, color: theme.strong, leading: 1.2, before: 4 * u, height: 70 * u }, { key: "place", size: (tall ? 23 : 30) * u, color: theme.title, leading: 1.18, before: 2 * u, height: 84 * u, min: 16 }, bodyRow("address", (tall ? 17.5 : 21) * u, theme.text, { before: 4 * u, height: 76 * u }), ...more,
];

/** A chapel whose rose window is the flower; petals come out when its door opens. */
export const ceremony: Build = (context) => {
  const room = around(context, placeRows(context)), k = Math.max(0.2, Math.min((room.bottom - room.top) / 372, room.w / 330)), next = random(4), loose = Array.from({ length: 13 }, () => ({ kind: Math.floor(next() * 4), x: (next() - 0.5) * 270, y: -14 + next() * 30, angle: next() * TAU, size: 34 + next() * 22 }));
  return { draw(c, t) {
    const wall = "#fff6ef", shade = "#f6d9cc", wine = "#8e1a35", open = part(t, 0.3, 0.62), bloom = part(t, 0, 0.55);
    c.save(); c.translate(room.x, room.bottom - ((room.bottom - room.top) - 372 * k) / 2 - 22 * k); c.scale(k, k);
    for (const [x, size, color] of [[-138, 150, "#6f9a72"], [142, 168, "#5c8a68"], [-106, 104, "#8bb084"], [112, 96, "#8bb084"]] as const) petal(c, 1, x, -size * 0.44, size, 0, 1, color);
    const block = (color: string, points: Array<[number, number]>, soft = false) => { c.save(); if (soft) { c.shadowColor = "rgba(86,12,34,.28)"; c.shadowBlur = 24; c.shadowOffsetY = 8; } c.fillStyle = color; c.beginPath(); points.forEach((point) => c.lineTo(...point)); c.closePath(); c.fill(); c.restore(); };
    block(wall, [[-92, 0], [-92, -190], [0, -272], [92, -190], [92, 0]], true); block(shade, [[34, 0], [34, -242], [92, -190], [92, 0]]);
    block(wine, [[-106, -186], [0, -282], [106, -186], [98, -174], [0, -262], [-98, -174]]); block(wall, [[-24, -262], [-24, -306], [24, -306], [24, -262], [0, -282]]); block(wine, [[-30, -304], [0, -334], [30, -304]]);
    c.strokeStyle = wine; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -330); c.lineTo(0, -356); c.moveTo(-9, -347); c.lineTo(9, -347); c.stroke(); c.fillStyle = "#d99a3c"; c.beginPath(); c.arc(0, -290, 8, Math.PI, 0); c.lineTo(10, -282); c.lineTo(-10, -282); c.fill();
    c.fillStyle = shade; c.beginPath(); c.arc(0, -178, 50, 0, TAU); c.fill(); flower(c, 0, -178, 112, lerp(START, FULL, bloom), bloom * 0.6);
    const arch = (inset: number) => { const w = 36 - inset; c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w, -64); c.quadraticCurveTo(-w, -96, 0, -112 + inset); c.quadraticCurveTo(w, -96, w, -64); c.lineTo(w, 0); c.closePath(); };
    c.fillStyle = shade; arch(-7); c.fill(); c.save(); arch(0); c.clip(); const glow = c.createLinearGradient(0, 0, 0, -110); glow.addColorStop(0, "#ffe9b8"); glow.addColorStop(1, "#ffb765"); c.fillStyle = glow; c.fillRect(-40, -114, 80, 116);
    for (const side of [-1, 1]) { c.save(); c.translate(side * 36, 0); c.scale(1 - 0.86 * open, 1); c.fillStyle = "#d63631"; c.fillRect(side > 0 ? -36 : 0, -116, 36, 116); c.fillStyle = "rgba(86,12,34,.24)"; c.fillRect(side > 0 ? -30 : 6, -52, 24, 40); c.fillRect(side > 0 ? -30 : 6, -84, 24, 24); c.restore(); } c.restore();
    block("#fffaf6", [[-52, 0], [52, 0], [62, 12], [-62, 12]]); block("#f3cfc0", [[-62, 12], [62, 12], [72, 24], [-72, 24]]);
    loose.forEach(({ kind, x, y, angle, size }, i) => { const out = part(t, 0.42 + i * 0.015, 0.72 + i * 0.015); if (out) petal(c, kind, x * out, lerp(-30, y + 14, out) - Math.sin(out * Math.PI) * 60, size, angle + (1 - out) * 4, 0.7); });
    c.restore();
  } };
};

/** The bus goes through hills with the shape of petals and leaves some behind. */
export const transport: Build = (context) => {
  const { W, H, tall, u, theme } = context, room = around(context, placeRows(context, [bodyRow("text", (tall ? 17.5 : 20) * u, theme.text, { before: 4 * u, height: H * 0.4 })])), road = tall ? lerp(room.top, room.bottom, 0.78) : H * 0.74, k = tall ? clamp((room.bottom - room.top) / 250, 0.42, 1) * Math.min(u, W / 390) * 1.15 : 1.5 * u, from = tall ? -W * 0.1 : W * 0.44, stop = tall ? W * 0.56 : W * 0.76;
  return { draw(c, t) {
    const go = 1 - (1 - clamp((t - 0.03) / 0.7)) ** 2.2, x = lerp(from - 150 * k, stop, go), left = tall ? -20 : W * 0.44, right = W + 20;
    c.save(); if (!tall) { c.beginPath(); c.roundRect(W * 0.46, H * 0.12, W * 0.49, H * 0.76, 40 * u); c.clip(); c.fillStyle = "#ffd3c2"; c.fillRect(W * 0.46, 0, W, H); }
    const hill = (cx: number, w: number, h: number, color: string) => { c.fillStyle = color; c.beginPath(); c.moveTo(cx - w, road + 4); c.bezierCurveTo(cx - w * 0.8, road - h * 1.1, cx - w * 0.2, road - h * 1.15, cx, road - h * 0.92); c.bezierCurveTo(cx + w * 0.3, road - h * 1.12, cx + w * 0.86, road - h * 0.9, cx + w, road + 4); c.fill(); }, span = right - left;
    hill(left + span * 0.24, span * 0.42, 128 * k, "#ffb9a6"); hill(left + span * 0.8, span * 0.4, 158 * k, "#ffa793"); hill(left + span * 0.52, span * 0.36, 82 * k, "#f58272");
    for (const [at, size, color] of [[0.1, 74, "#6f9a72"], [0.93, 92, "#5c8a68"], [0.34, 56, "#8bb084"]] as const) petal(c, 1, left + span * at, road - size * k * 0.42, size * k, 0, 1, color);
    const deep = tall ? Math.max(40 * k, room.bottom - road) : H; c.fillStyle = "#560c22"; c.fillRect(left, road, span, 34 * k); c.fillStyle = "#ffc9bd"; for (let i = 0; i < 14; i++) c.fillRect(left + ((i + 0.3) * span) / 13, road + 15 * k, 22 * k, 3.5 * k); if (!tall) { c.fillStyle = "#f58272"; c.fillRect(left, road + 34 * k, span, deep); }
    for (let i = 0; i < 9; i++) { const behind = ((i + 1) / 9) * 210 * k, y = road - (14 + Math.sin(i * 2.4 + go * 9) * 16 + i * 4) * k; if (go < 1 || i > 2) petal(c, i, x - 92 * k - behind, go < 1 ? y : lerp(y, road + 6 * k, ease((t - 0.73) / 0.2)), 36 * k, i * 1.7 + go * 12, 0.75); }
    c.save(); c.translate(x, road + 10 * k); c.scale(k, k); c.shadowColor = "rgba(86,12,34,.35)"; c.shadowBlur = 16; c.shadowOffsetY = 7; c.fillStyle = "#d63631"; c.beginPath(); c.roundRect(-90, -82, 180, 70, [16, 24, 10, 10]); c.fill(); c.shadowColor = "transparent";
    c.fillStyle = "#fff4ee"; c.fillRect(-90, -35, 180, 6); c.fillStyle = "#ffe9dd"; for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(-80 + i * 34, -71, 28, 27, 5); c.fill(); } c.beginPath(); c.roundRect(57, -71, 31, 33, [5, 16, 3, 3]); c.fill(); c.fillStyle = "#ffb84a"; c.beginPath(); c.arc(86, -22, 4.5, 0, TAU); c.fill();
    flower(c, -52, -24, 30, FULL, go * 6);
    for (const wheel of [-52, 52]) { c.save(); c.translate(wheel, -10); c.rotate(x / (14 * k)); c.fillStyle = "#2c0613"; c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.fill(); c.fillStyle = "#ffc9bd"; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(Math.cos((i * TAU) / 5) * 5, Math.sin((i * TAU) / 5) * 5, 4.2, 2.6, (i * TAU) / 5, 0, TAU); c.fill(); } c.restore(); }
    c.restore(); c.restore();
  } };
};

/** Clothes on a golden rail. */
export const dress: Build = (context) => {
  const { facts, H, tall, u, theme } = context, room = around(context, [{ key: "title", size: (tall ? 46 : 72) * u, color: theme.title, leading: 1.06, height: H * 0.24 }, bodyRow("text", (tall ? 19 : 23) * u, theme.text, { before: 8 * u, height: H * 0.3 })], false), outfits = OUTFITS[facts.dress!.code], n = outfits.length, reserved = new Set(facts.colors?.known.map(({ name }) => name));
  const k = Math.min((room.bottom - room.top - 40 * u) / (GARMENT.h + 26), room.w / n / GARMENT.w, 1.7 * u), high = (GARMENT.h + 26) * k, rail = room.top + (room.bottom - room.top - high) / 2, step = Math.min(room.w / n, GARMENT.w * k * 1.06), half = (step * n) / 2 + 12 * u;
  return { draw(c, t) {
    c.strokeStyle = "#d99a3c"; c.lineWidth = 5 * u; c.lineCap = "round"; c.beginPath(); c.moveTo(room.x - half, rail); c.lineTo(room.x + half, rail); c.stroke(); for (const side of [-1, 1]) flower(c, room.x + side * half, rail, 50 * u, FULL, side);
    outfits.forEach((name, i) => { const k1 = part(t, i * 0.12, 0.42 + i * 0.12), swing = Math.sin(t * 9 + i) * 0.05 * (1.1 - t); c.save(); c.translate(room.x + (i - (n - 1) / 2) * step, rail + 2 * u); c.rotate(swing); c.scale(k * lerp(0.2, 1, k1), k); c.translate(0, 26); garment(c, name, reserved); c.restore(); });
  } };
};

/** The same flower in each reserved color, with its name. */
export const colors: Build = (context) => {
  const { facts, H, tall, u, theme } = context, room = around(context, [{ key: "title", size: (tall ? 46 : 70) * u, color: theme.title, leading: 1.06, height: H * 0.24 }, { key: "written", size: (tall ? 27 : 34) * u, color: theme.strong, leading: 1.18, before: 8 * u, height: 130 * u, min: 16 }, bodyRow("text", (tall ? 18 : 22) * u, theme.text, { before: 8 * u })], false), { known } = facts.colors!, n = known.length;
  const columns = Math.max(1, tall ? (n <= 2 ? n : n === 4 ? 2 : 3) : Math.min(n, n > 4 ? Math.ceil(n / 2) : 2)), rows = Math.max(1, Math.ceil(n / columns)), cell = room.w / columns, high = Math.min((room.bottom - room.top) / rows, cell * 1.2, 250 * u), size = Math.min(cell * 0.96, high - 34 * u), start = room.top + (room.bottom - room.top - high * rows) / 2;
  return { draw(c, t) {
    known.forEach(({ name, hex }, i) => {
      const row = Math.floor(i / columns), inRow = row === rows - 1 ? n - row * columns : columns, x = room.x + ((i % columns) - (inRow - 1) / 2) * cell, y = start + high * row + size / 2, from = (i * 0.4) / n, k = part(t, from, from + 0.4);
      if (!k) return;
      tintedFlower(c, x, y, size * lerp(0.4, 1, k), hex, (1 - k) * -1.4); c.save(); c.globalAlpha *= part(t, from + 0.2, from + 0.4); write(c, capitalize(name), x, y + size / 2 + 20 * u, 24 * u, theme.title, { width: cell * 0.94 }); c.restore();
    });
  } };
};

/** Petals and envelopes rain until they fill the foot of the page, or a box closes with the flower as its bow. */
export const gifts: Build = (context) => {
  const { facts, W, H, full, tall, u, theme, left, texts } = context, { mode } = facts.gifts!, rain = mode === "cash_envelopes", letter = mode === "transfer", rows: Row[] = [{ key: "title", size: (tall ? (rain ? 66 : 50) : 96) * u, color: theme.title, leading: 1.02, height: H * (tall ? 0.24 : 0.42) }, bodyRow("text", (tall ? 19 : 24) * u, theme.text, { before: 14 * u, height: H * 0.44 })];
  const info = texts.stack(tall ? W * (rain ? 0.78 : 0.85) : W * 0.4, rows), top = tall ? H * 0.07 : rain ? H * 0.12 : (H - info.height) / 2, low = info.place(left, top), floor = tall ? clamp((full - low - 20 * u) / full, 0.1, 0.42) : 0.32;
  const next = random(11), lines = tall ? 8 : 6, count = rain ? (tall ? 88 : 170) : tall ? 26 : 50, per = count / (rain ? lines : 2), things = Array.from({ length: count }, (_, i) => {
    const line = Math.floor(i / per), across = (i % per) / per, x = (across + (next() - 0.5) * 0.12) * W * 1.08 - W * 0.04, y = rain ? full * (1.02 - ((floor * line) / lines) * (0.92 + 0.16 * Math.sin(across * 6 + line))) : full + (12 - next() * 34) * u;
    return { x, y, line, envelope: rain && i % 5 === 2, size: next(), spin: next() * TAU, lean: next() - 0.5, wait: -0.1 + (i / count) * 0.66, kind: i % 4 };
  }).sort((one, other) => one.line - other.line || Number(one.envelope) - Number(other.envelope));
  const box = { x: tall ? W / 2 : W * 0.73, w: tall ? Math.min((full * 0.96 - low - 40 * u) * 0.78, 262 * u) : 380 * u }, base = tall ? Math.min(full - 44 * u, H * 0.97) : H * 0.86;
  return { draw(c, t) {
    if (!rain) {
      const w = box.w, h = w * (letter ? 0.68 : 0.8), y = tall ? base - ((base - low) - h * 1.35) / 2 : base - (H * 0.72 - h) / 2, up = part(t, 0, 0.3), lid = part(t, 0.25, 0.5), bow = part(t, 0.45, 0.8);
      if (letter) { c.save(); c.globalAlpha *= up; envelope(c, box.x, y - h / 2 + (1 - up) * 90 * u, w * 1.16, -0.04, "#fffaf6", "#d63631"); c.restore(); flower(c, box.x + 4 * u, y - h * 0.42, w * 0.5 * bow, lerp(START, FULL, bow), bow); }
      else {
        c.save(); c.translate(box.x, y); c.scale(1, lerp(0.05, 1, up)); c.shadowColor = "rgba(86,12,34,.34)"; c.shadowBlur = 30; c.shadowOffsetY = 14; c.fillStyle = "#8e1a35"; c.fillRect(-w * 0.45, -h * 0.76, w * 0.9, h * 0.76); c.shadowColor = "transparent"; c.fillStyle = "rgba(40,0,16,.2)"; c.fillRect(w * 0.12, -h * 0.76, w * 0.33, h * 0.76); c.fillStyle = "#ffb199"; c.fillRect(-w * 0.07, -h * 0.76, w * 0.14, h * 0.76); c.restore();
        if (lid) { c.save(); c.globalAlpha *= clamp(lid * 3); c.translate(box.x, y - h * 0.76 - (1 - lid) * h * 0.6); c.rotate((1 - lid) * 0.14); c.shadowColor = "rgba(86,12,34,.3)"; c.shadowBlur = 14; c.shadowOffsetY = 7; c.fillStyle = "#a82443"; c.fillRect(-w * 0.5, -h * 0.17, w, h * 0.2); c.shadowColor = "transparent"; c.fillStyle = "#ffc9bd"; c.fillRect(-w * 0.07, -h * 0.17, w * 0.14, h * 0.2); c.restore(); }
        if (bow) flower(c, box.x, y - h * 0.98, w * 0.62 * bow, lerp(START, FULL, bow), bow * 0.8);
      }
    }
    for (const { x, y, envelope: letters, size, spin, lean, wait, kind } of things) {
      const z = clamp((t - wait) / 0.26); if (!z) continue;
      const wave = Math.cos(z * 8 + spin), py = lerp(-H * 0.2, y, z ** 1.15), px = x + Math.sin(z * 7 + spin) * 26 * u * (1 - z);
      if (letters) envelope(c, px, py, (70 + size * 26) * u, lean * 1.3 + (1 - z) * 2.4 * lean, kind % 2 ? "#fffaf6" : "#ffe1d5", kind % 2 ? "#d63631" : "#560c22"); else petal(c, kind, px, py, (112 + size * 50) * u, spin + (1 - z) * 4, z < 1 ? lerp(wave, 0.75, z * z) : 0.75);
    }
  } };
};

export const note: Build = ({ W, H, tall, u, left, theme, texts }) => {
  const text = texts.stack(tall ? W * 0.85 : W * 0.46, [{ key: "title", size: (tall ? 44 : 66) * u, color: theme.title, leading: 1.08, height: H * 0.2 }, bodyRow("text", (tall ? 20 : 25) * u, theme.text, { before: 14 * u, leading: 1.42, height: H * 0.56 })]);
  text.place(left, tall ? clamp(H * 0.62 - text.height / 2, H * 0.12, H * 0.95 - text.height) : (H - text.height) / 2);
  return { draw() {} };
};

/** The name that the guest writes takes the place of the question, and the flower answers with them. */
export const rsvp: Build = ({ facts, W, H, tall, u, left, theme, still, style, text, texts, play, bloom, signature }) => {
  const width = tall ? W * 0.84 : 400 * u, x = tall ? (W - width) / 2 : left, high = Math.max(46, (tall ? 52 : 58) * u), align = tall ? "center" as const : "left" as const, anchor = tall ? W / 2 : left, half = (width - 10 * u) / 2, letters = { size: Math.max(15, 18 * u), family: BODY };
  const size = (tall ? 48 : 84) * u, head = texts.stack(tall ? W * 0.88 : W * 0.42, [{ key: "title", size, color: theme.title, leading: 1.08, height: size * 1.4 }, bodyRow("deadline", (tall ? 17 : 21) * u, theme.strong, { before: 4 * u }), bodyRow("status", (tall ? 17 : 21) * u, theme.text, { before: 2 * u, height: 56 * u })], align);
  const field = texts.stack(width, [{ key: "field", ...letters, color: "#fff4ee", button: { w: width, h: high, background: "rgba(255,255,255,.12)" } }]), yes = texts.stack(half, [{ key: "yes", ...letters, color: "#ffffff", button: { w: half, h: high, background: theme.button } }]), no = texts.stack(half, [{ key: "no", ...letters, color: "#fff4ee", button: { w: half, h: high, background: "transparent" } }]), footer = texts.stack(tall ? W * 0.84 : W * 0.42, [bodyRow("footer", (tall ? 16.5 : 19) * u, theme.strong, { height: 64 * u })], align);
  const novi = text("novi"), form = novi ? Math.max(H * 0.34, facts.guest.length > 26 ? 262 * u : 0) : field.height ? high * 2 + 26 * u : 0, total = head.height + form + (footer.height ? footer.height + 14 * u : 0) + 14 * u, top = tall ? Math.min(H * 0.475, H * 0.965 - total - (signature ? SIGNATURE_ROOM : 0)) : (H - total) / 2, low = head.place(anchor, top) + 12 * u;
  field.place(x, low); yes.place(x, low + high + 10 * u); no.place(x + half + 10 * u, low + high + 10 * u);
  if (novi) style(novi, { position: "absolute", left: `${x}px`, width: `${width}px`, top: `${low}px`, maxHeight: `${H * 0.4}px`, overflowY: "auto" });
  footer.place(anchor, low + form + 2 * u);
  const title = text("title");
  let guest = "", goal = 0, named = 0, running = false;
  return {
    alive: true,
    reply({ name, coming, settled }) {
      goal = coming ? 1 : 0;
      // Novi already names the guest under the question.
      if (!novi) { if (name !== guest) named = 0; guest = name; style(title, { color: "transparent" }); }
      if (still || settled) { bloom.now = goal; named = 1; return; }
      if (running) return;
      running = true;
      play((elapsed) => { bloom.now = goal > bloom.now ? Math.min(goal, bloom.now + elapsed / 2600) : Math.max(goal, bloom.now - elapsed / 1200); named = Math.min(1, named + elapsed / 900); return (running = bloom.now !== goal || named < 1); });
    },
    draw() {},
    over(c: Ink) { if (guest) { c.save(); c.globalAlpha *= ease(named); write(c, guest, anchor, top + size * 0.86, size, mix(theme.title, theme.strong, 0.5), { align: tall ? "center" : "left", width: tall ? W * 0.86 : W * 0.42 }); c.restore(); } },
  };
};
