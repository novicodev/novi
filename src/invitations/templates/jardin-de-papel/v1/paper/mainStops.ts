import { capitalize } from "@/invitations/kit/scenes/facts";
import type { TimeLeft } from "@/invitations/kit/countdown/useCountdown";
import { pieces, type Drawing, type StopContext } from "./journey";
import { bodyRow, buttonRow } from "./layout";
import { BODY, card, clamp, CREAM, cut, lerp, mist, mix, newCanvas, part, place, rosette, TAU, TITLE, widthOf, write, type Ink, type Piece } from "./material";
import { airOf } from "./stops";
import { house, meadow, tree } from "./scenery";

type Build = (context: StopContext) => Drawing;

/** The first sheet: the letters XV are its windows, and the camera goes through the X. */
export const cover: Build = ({ facts, W, full, tall, u, cx, cy, still, texts, theme, photo }) => {
  const { flowers, roses, leaves } = pieces(), greens = leaves(theme), framed = still && photo?.naturalWidth, letter = (tall ? 268 : 430) * u * (framed ? 0.62 : 1), baseline = cy + (tall ? (framed ? -150 : -20) : 96) * u, scale = Math.min(2, window.devicePixelRatio || 1), veil = newCanvas(W * scale, full * scale), v = veil.getContext("2d")!;
  // The vanishing point falls inside the X, so the way goes through the letter.
  const anchor = { x: (tall ? -62 : -105) * u, y: (tall ? -110 : -50) * u };
  const text = texts.stack(tall ? W * 0.88 : W * 0.6, [
    { key: "name", size: (tall ? 74 : 92) * u * (framed ? 0.75 : 1), color: "#ffd0dc", leading: 1, height: (tall ? 132 : 104) * u, min: 24 }, bodyRow("date", (tall ? 18 : 22) * u, "#e6f6ec", { before: 9 * u }), { key: "guest", size: (tall ? 24 : 29) * u, color: "#ffd68c", leading: 1.2, before: 8 * u, height: 62 * u }, bodyRow("hint", (tall ? 15 : 16) * u, "#b9e2d3", { before: (tall ? 16 : 14) * u }),
  ]);
  text.place(cx, baseline + (tall ? 30 : 24) * u);
  const stretch = tall ? full / W / 2.164 : 1;
  const garden: Array<[Piece, number, number, number, number]> = tall
    ? [[greens[0], -190, -330, 1.1, 0.9], [greens[1], 190, -300, 1.1, 2.3], [greens[1], -214, 290, 0.9, -0.5], [greens[0], 210, 330, 1, -2.35], [greens[2], -176, 150, 0.8, 2.2], [greens[2], 180, 40, 0.8, 0.3], [greens[0], 60, 440, 0.8, -1.7], [greens[1], -70, 440, 0.8, -1.5],
      [flowers.pink, -168, -372, 1.25, 0.2], [flowers.cream, -88, -404, 0.8, 0.9], [roses[0], -186, -280, 0.85, 1], [flowers.orange, 176, -360, 1, 0.5], [flowers.lilac, 196, -274, 0.72, 1], [flowers.white, -186, 320, 1.05, 0], [roses[1], -120, 392, 0.95, 2], [flowers.pink, 172, 372, 1.35, 0.7], [flowers.cream, 90, 412, 0.85, 0.1], [roses[2], 196, 280, 0.8, 1], [flowers.lilac, -186, 402, 0.9, 0.3], [flowers.orange, 10, 424, 0.8, 1.3]]
    : [[greens[0], -690, -330, 1.8, 0.7], [greens[1], 690, -330, 1.8, 2.5], [greens[1], -690, 330, 1.8, -0.6], [greens[0], 700, 330, 1.9, -2.6], [greens[2], -470, 420, 1.4, -1], [greens[2], 470, 420, 1.4, -2.2],
      [flowers.pink, -650, -370, 2, 0.2], [flowers.cream, -500, -420, 1.3, 0.9], [roses[0], -700, -200, 1.4, 1], [flowers.orange, 640, -380, 1.7, 0.5], [flowers.lilac, 700, -230, 1.2, 1], [flowers.white, -670, 330, 1.8, 0], [roses[1], -520, 410, 1.5, 2], [flowers.pink, 640, 380, 2.1, 0.7], [flowers.cream, 470, 420, 1.4, 0.1], [roses[2], 700, 220, 1.3, 1]];
  const spreadX = tall ? 1 : W / 1280 / u, picture = framed ? portraitFrame({ photo, focus: facts.focus, h: (cy * 2 - baseline - text.height) * 0.8, u }) : null;
  return { draw(c, d) {
    const e = 1 / d, slide = clamp((e - 1) / 14), ax = cx + anchor.x, ay = cy + anchor.y;
    const world = (k: Ink) => { k.translate(lerp(ax, cx, slide), lerp(ay, cy, slide)); k.scale(e, e); k.translate(-ax, -ay); }, letters = (k: Ink) => { k.font = `900 ${letter}px ${TITLE}`; k.textAlign = "center"; k.textBaseline = "alphabetic"; k.fillStyle = "#000000"; k.fillText("XV", cx, baseline); };
    const sheet = (fill: string | CanvasGradient, holes: Array<[number, number]>) => {
      v.setTransform(1, 0, 0, 1, 0, 0); v.globalCompositeOperation = "copy"; v.fillStyle = "transparent"; v.fillRect(0, 0, 1, 1);
      v.setTransform(scale, 0, 0, scale, 0, 0); v.globalCompositeOperation = "source-over"; v.fillStyle = fill; v.fillRect(0, 0, W, full); v.globalCompositeOperation = "destination-out";
      for (const [drop, alpha] of holes) { v.save(); world(v); v.translate(drop * 0.55 * u, drop * u); v.globalAlpha = alpha; letters(v); v.restore(); }
      c.drawImage(veil, 0, 0, W, full);
    };
    // The shadow of the sheet on what is seen through the letters, and then the sheet itself.
    sheet("rgba(4,28,28,.42)", [[4, 0.4], [9, 0.5], [15, 0.7]]);
    const green = v.createLinearGradient(0, 0, W, full); green.addColorStop(0, "#14625a"); green.addColorStop(1, "#0c423d");
    sheet(green, [[0, 1]]);
    c.save(); world(c); c.font = `900 ${letter}px ${TITLE}`; c.textAlign = "center"; c.strokeStyle = "rgba(255,255,255,.42)"; c.lineWidth = 1.5 * u; c.strokeText("XV", cx, baseline);
    if (e < 9) for (const [piece, x, y, size, angle] of garden) place(c, piece, cx + x * u * spreadX, full / 2 + y * u * stretch * (tall ? W / 390 / u : full / 800 / u), size * u * 0.82, angle, greens.includes(piece) ? 0.1 : 0.5);
    if (picture) place(c, picture, cx, cy * 2 - picture.h * 0.52);
    c.restore();
  } };
};

/** The photograph in an arch of paper, with cut scallops around it. */
function portraitFrame({ photo, focus, h, u, w = h * 0.68 }: { photo: HTMLImageElement | null; focus: "center" | "top" | "bottom"; h: number; u: number; w?: number }): Piece {
  const edge = 24 * u, border = 13 * u;
  return cut(w + 2 * edge, h + 2 * edge, (c) => {
    const arch = (inset: number) => { const r = w / 2 - inset; c.beginPath(); c.moveTo(edge + inset, edge + h - inset); c.lineTo(edge + inset, edge + w / 2); c.arc(edge + w / 2, edge + w / 2, r, Math.PI, 0); c.lineTo(edge + w - inset, edge + h - inset); c.closePath(); };
    const around = Math.PI * (w / 2) + 2 * (h - w / 2) + w, bumps = Math.round(around / (17 * u)), scallop = (length: number): [number, number] => { const side = h - w / 2, turn = Math.PI * (w / 2); return length < side ? [edge, edge + h - length] : length < side + turn ? [edge + w / 2 + Math.cos(Math.PI + (length - side) / (w / 2)) * (w / 2), edge + w / 2 + Math.sin(Math.PI + (length - side) / (w / 2)) * (w / 2)] : length < side * 2 + turn ? [edge + w, edge + w / 2 + length - side - turn] : [edge + w - (length - side * 2 - turn), edge + h]; };
    c.shadowColor = "rgba(10,40,40,.42)"; c.shadowBlur = 26; c.shadowOffsetY = 14; c.fillStyle = CREAM; c.beginPath(); for (let i = 0; i < bumps; i++) { const [x, y] = scallop((around * i) / bumps); c.moveTo(x + 9.5 * u, y); c.arc(x, y, 9.5 * u, 0, TAU); } c.fill(); c.shadowColor = "transparent"; arch(0); c.fill();
    c.strokeStyle = "#ffb0c6"; c.lineWidth = 1.5 * u; arch(border * 0.5); c.stroke();
    c.save(); arch(border); c.clip();
    if (photo?.naturalWidth) { const scale = Math.max(w / photo.naturalWidth, h / photo.naturalHeight), pw = photo.naturalWidth * scale, ph = photo.naturalHeight * scale; c.drawImage(photo, edge + (w - pw) / 2, edge + (h - ph) * { top: 0, center: 0.35, bottom: 1 }[focus], pw, ph); } else { c.fillStyle = "#cfe9df"; c.fillRect(0, 0, w + 2 * edge, h + 2 * edge); }
    // The frame is above the picture, so its edge throws a shadow on it.
    c.strokeStyle = "rgba(20,8,30,.22)"; c.lineWidth = 7 * u; arch(border); c.stroke(); c.restore();
  });
}
export const portrait: Build = ({ facts, photo, W, H, tall, u, cx, cy, theme }) => {
  const { flowers, roses, leaves } = pieces(), greens = leaves(theme), h = tall ? Math.min(H * 0.8, W * 1.24) : H * 0.8, w = h * 0.68, frame = portraitFrame({ photo, focus: facts.focus, h, u }), left = cx - w / 2, right = cx + w / 2, top = cy - h / 2, bottom = cy + h / 2;
  return { draw(c) {
    place(c, greens[0], left + 14 * u, top + 70 * u, u * 1.1, -2.4, 0.1); place(c, greens[1], right - 10 * u, bottom - 50 * u, u * 1.1, 0.6, 0.1); place(c, greens[0], right - 30 * u, top + 60 * u, u, -0.7, 0.1); place(c, greens[1], left + 10 * u, bottom - 40 * u, u, 2.5, 0.1);
    place(c, frame, cx, cy);
    place(c, flowers.pink, left + 4 * u, bottom - 14 * u, u * 1.15, 0.2); place(c, roses[1], left + 74 * u, bottom + 8 * u, u * 0.8, 1); place(c, flowers.cream, left - 12 * u, bottom - 96 * u, u * 0.7, 0.8); place(c, flowers.orange, right - 12 * u, bottom - 4 * u, u, 0.6); place(c, flowers.lilac, right + 8 * u, bottom - 84 * u, u * 0.66, 1.2); place(c, roses[0], right - 78 * u, bottom + 10 * u, u * 0.72, 2);
    place(c, flowers.white, left + w * 0.12, top + w * 0.16, u * 0.8, 0.4); place(c, roses[2], left + w * 0.27, top + w * 0.02, u * 0.6, 1);
  } };
};

/** A card among flowers, as tall as its text. */
export const message: Build = ({ H, W, tall, u, cx, cy, theme, texts }) => {
  const { flowers, roses, leaves } = pieces(), greens = leaves({ ...theme, leaves: ["#2b8f74", "#8fcf95", "#5bb28d"] }), w = tall ? Math.min(W * 0.84, 330 * u) : 520 * u, pad = (tall ? 30 : 48) * u;
  const text = texts.stack(w - 2 * pad, [
    { key: "text", size: (tall ? 31 : 34) * u, color: "#b01650", leading: 1.2, height: H * 0.6, min: 15 }, bodyRow("hosts", 17 * u, "#3d4a45", { before: 18 * u, height: 100 * u }),
  ]), h = text.height + (tall ? 84 : 92) * u, x = cx - w / 2, y = cy - h / 2;
  text.place(cx, y + (h - text.height) / 2);
  return { draw(c) {
    place(c, greens[0], x + w * 0.08, y + h * 0.1, u * 1.1, -2.5, 0.1); place(c, greens[1], x + w * 0.9, y + h * 0.92, u * 1.1, 0.7, 0.1); place(c, greens[0], x + w * 0.86, y + h * 0.08, u, -0.8, 0.1); place(c, greens[1], x + w * 0.1, y + h * 0.92, u, 2.4, 0.1);
    card(c, x, y, w, h, 26 * u); c.strokeStyle = "#ffb0c6"; c.lineWidth = 1.5 * u; c.beginPath(); c.roundRect(x + 11 * u, y + 11 * u, w - 22 * u, h - 22 * u, 18 * u); c.stroke();
    place(c, flowers.pink, x + 14 * u, y + 8 * u, u * 0.92, 0.2); place(c, roses[1], x + w * 0.27, y - 10 * u, u * 0.7, 1); place(c, flowers.cream, x + w - 14 * u, y + h - 10 * u, u * 0.92, 0.9); place(c, roses[0], x + w * 0.72, y + h + 10 * u, u * 0.72, 2); place(c, flowers.white, x - 8 * u, y + 84 * u, u * 0.56, 1.4); place(c, flowers.lilac, x + w + 6 * u, y + h - 88 * u, u * 0.58, 0.4);
  } };
};

/** Folded rosettes that open like fans: the days in the big one, and the hours, minutes and seconds under it. */
export const countdown: Build = ({ tall, u, cx, cy, theme, texts }) => {
  const { flowers, roses, leaves } = pieces(), greens = leaves(theme), r = (tall ? 128 : 160) * u, x = cx - (tall ? 0 : 230 * u), y = cy + (tall ? -62 : 0) * u;
  texts.stack((tall ? 340 : 420) * u, [{ key: "title", size: (tall ? 46 : 64) * u, color: theme.title, leading: 1.1 }]).place(tall ? cx : cx + 200 * u, tall ? y - r - 86 * u : cy - 190 * u);
  const small = (tall ? [[-118, 184, 52], [2, 214, 55], [120, 178, 52]] : [[44, 40, 72], [204, 40, 72], [364, 40, 72]]).map(([dx, dy, size], i) => ({ x: cx + dx * u, y: cy + dy * u, r: size * u, label: ["horas", "minutos", "segundos"][i], unit: (["hours", "minutes", "seconds"] as const)[i], colors: [["#f58a2a", "#fff1c4"], ["#7d4fc4", "#e5d6fb"], ["#1a8f7c", "#c9efdc"]][i] }));
  let left: TimeLeft = { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: false };
  return {
    tick(next) { left = next; },
    draw(c, t) {
      c.strokeStyle = "rgba(120,10,60,.4)"; c.lineWidth = 1.2 * u;
      for (const end of [{ x, y }, ...small]) { c.beginPath(); c.moveTo(end.x, end.y); c.lineTo(end.x, end.y - cy * 5); c.stroke(); }
      const leafy = part(t, 0.3, 0.5); place(c, greens[1], x - r * 0.74, y + r * 0.72, u * leafy, 2.4, 0.1); place(c, greens[0], x + r * 0.72, y - r * 0.72, u * leafy, -0.8, 0.1);
      rosette(c, x, y, r, ["#d42566", "#ff8db0"], { folds: 34, open: part(t, 0.02, 0.42), disc: CREAM, turn: (1 - part(t, 0, 0.5)) * -1.2 });
      place(c, flowers.cream, x - r * 0.78, y + r * 0.7, u * 0.8 * part(t, 0.4, 0.6), 0.3); place(c, flowers.white, x + r * 0.8, y - r * 0.68, u * 0.76 * part(t, 0.45, 0.65), 0.8); place(c, roses[1], x + r * 0.98, y - r * 0.36, u * 0.55 * part(t, 0.5, 0.7), 1);
      small.forEach(({ colors, unit, ...at }, i) => rosette(c, at.x, at.y, at.r, colors, { folds: 20, open: part(t, 0.18 + i * 0.09, 0.5 + i * 0.09), disc: CREAM, core: 0.68, turn: (-left[unit] * TAU) / 60 }));
      c.save(); c.globalAlpha *= part(t, 0.3, 0.45); write(c, String(left.days), x, y + r * 0.13, r * 0.53, "#a3124a", { width: r * 1.02 }); write(c, left.days === 1 ? "día" : "días", x, y + r * 0.36, Math.max(14.5, r * 0.155), "#5e1233", { family: BODY }); c.restore();
      small.forEach(({ unit, label, colors, ...at }, i) => { c.save(); c.globalAlpha *= part(t, 0.4 + i * 0.09, 0.55 + i * 0.09); const size = Math.max(14.5, 16.5 * u), low = at.y + at.r + 21 * u; write(c, String(left[unit]).padStart(2, "0"), at.x, at.y + at.r * 0.22, at.r * 0.72, mix(colors[0], "#3a0a30", 0.5)); mist(c, at.x, low - size * 0.34, widthOf(label, size, BODY), size, airOf(theme)); write(c, label, at.x, low, size, "#5e1233", { family: BODY }); c.restore(); });
    },
  };
};

/** The month as a sheet of little doors; behind the one of the day there is a flower. */
export const date: Build = ({ facts, tall, u, cx, cy, theme, W }) => {
  const { flowers, roses, leaves } = pieces(), greens = leaves(theme), { moments } = facts, [year, month] = facts.date.split("-").map(Number), days = new Date(Date.UTC(year, month, 0)).getUTCDate(), shift = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7, rows = Math.ceil((shift + days) / 7);
  const w = (tall ? 330 : 420) * u, cell = w / 7, h = cell * rows, head = 88 * u, pad = 13 * u, foot = moments.length ? (tall ? 128 : 0) * u : 0, x = cx + (tall ? 0 : 190 * u) - w / 2, y = cy - (head + h + pad + foot) / 2 + head;
  const tones = ["#ffe3b0", "#ffd0a6", "#ffdcc9", "#fff0c4"], doorAt = (day: number) => { const i = day - 1 + shift; return { column: i % 7, row: Math.floor(i / 7), x: x + (i % 7) * cell, y: y + Math.floor(i / 7) * cell }; }, chosen = doorAt(facts.day), side = cell - 6 * u;
  const hours = (c: Ink, t: number) => {
    const middle = tall ? cx : cx - 300 * u, top = tall ? y + h + pad + 38 * u : cy - 90 * u;
    c.save(); c.globalAlpha *= part(t, 0.05, 0.3);
    if (tall && moments.length) mist(c, middle, top + 24 * u, W * 0.8, 78 * u, airOf(theme));
    write(c, `${facts.weekday} ${facts.day}`, middle, top, (tall ? 24 : 40) * u, theme.title);
    moments.forEach(({ hour, label }, i) => {
      const n = moments.length, column = tall ? (W * 0.92) / n : 0, mx = tall ? middle + (i - (n - 1) / 2) * column : middle, my = tall ? top + 42 * u : top + (62 + i * 84) * u;
      write(c, hour, mx, my, (tall ? (n > 2 ? 23 : 31) : 44) * u, theme.strong, { width: tall ? column * 0.94 : 330 * u }); write(c, label, mx, my + (tall ? 24 : 30) * u, Math.max(14.5, (tall ? 16.5 : 20) * u), theme.soft, { family: BODY });
    });
    c.restore();
  };
  return { draw(c, t) {
    place(c, greens[0], x + w * 0.98, y - head * 0.8, u, -0.7, 0.1); place(c, greens[1], x + w * 0.02, y + h * 1.03, u, 2.4, 0.1);
    card(c, x - pad, y - head, w + pad * 2, h + head + pad, 20 * u);
    write(c, capitalize(facts.month), x + w / 2, y - 44 * u, 38 * u, "#c23a12", { width: w * 0.62 });
    "LMMJVSD".split("").forEach((day, i) => write(c, day, x + (i + 0.5) * cell, y - 9 * u, Math.max(14, 14.5 * u), "#a4583a", { family: BODY }));
    for (let day = 1; day <= days; day++) {
      if (day === facts.day) continue;
      const door = doorAt(day), k = part(t, 0.02 + door.column * 0.02 + door.row * 0.03, 0.16 + door.column * 0.02 + door.row * 0.03);
      c.fillStyle = "rgba(150,60,10,.16)"; c.fillRect(door.x + 4.5 * u, door.y + 5.5 * u, side, side * k); c.fillStyle = tones[(day * 5) % 4]; c.fillRect(door.x + 3 * u, door.y + 3 * u, side, side * k);
      c.save(); c.globalAlpha *= k; write(c, String(day), door.x + cell / 2, door.y + cell / 2 + 5.5 * u, Math.max(14, 15 * u), "#a4552c", { family: BODY }); c.restore();
    }
    const swing = part(t, 0.38, 0.6), bloom = part(t, 0.5, 0.82), half = side / 2;
    c.save(); c.translate(chosen.x + cell / 2, chosen.y + cell / 2); c.fillStyle = "#7d1038"; c.fillRect(-half, -half, side, side);
    const warm = c.createRadialGradient(0, 0, 0, 0, 0, side * 0.7); warm.addColorStop(0, "#ffcf5a"); warm.addColorStop(1, "rgba(220,40,90,.2)"); c.fillStyle = warm; c.fillRect(-half, -half, side, side);
    if (bloom) { place(c, greens[2], 0, 0, u * 0.62 * bloom, -2.5, 0.05); place(c, greens[2], 0, 0, u * 0.62 * bloom, 0.5, 0.05); place(c, greens[2], 0, 0, u * 0.55 * bloom, 2.2, 0.05); place(c, flowers.pink, 0, 0, u * 1.02 * bloom, (1 - bloom) * -1.6); c.fillStyle = CREAM; c.beginPath(); c.arc(0, 0, 24 * u * bloom, 0, TAU); c.fill(); write(c, String(facts.day), 0, 10 * u * bloom, 29 * u * bloom, "#b01650"); }
    if (swing < 1) for (const hinge of [-1, 1]) { c.save(); c.translate(hinge * half, 0); c.scale(Math.cos(swing * 1.5), 1); c.fillStyle = mix("#ff8f6b", "#7d1038", swing * 0.3); c.fillRect(hinge > 0 ? -half : 0, -half, half, side); c.restore(); }
    if (swing < 0.5) { c.save(); c.globalAlpha *= 1 - swing * 2; write(c, String(facts.day), 0, 5.5 * u, 15 * u, "#5c0d2b", { family: BODY }); c.restore(); }
    c.restore();
    place(c, flowers.white, x - pad, y - head * 0.9, u * 0.8, 0.4); place(c, roses[1], x + 34 * u, y - head * 1.03, u * 0.55, 1); place(c, flowers.lilac, x + w + pad, y + h + pad, u * 0.72, 0.4);
    hours(c, t);
  } };
};

/** A pop-up town: the houses rise and a dotted path arrives at the party. The map is a drawing; the button opens the real one. */
export const reception: Build = ({ H, tall, u, cx, cy, theme, texts }) => {
  const { flowers, roses, leaves } = pieces(), greens = leaves(theme), column = (tall ? 350 : 460) * u;
  const info = texts.stack(column, [
    { key: "title", size: (tall ? 39 : 54) * u, color: theme.title, leading: 1.08, height: (tall ? 92 : 170) * u, min: 20 }, { key: "when", size: (tall ? 22 : 28) * u, color: theme.strong, leading: 1.25, before: 5 * u }, bodyRow("address", (tall ? 17 : 20) * u, theme.soft, { before: 4 * u, height: 76 * u }),
    ...(tall ? [] : [buttonRow(tall, u, "#4b2d80")]),
  ]), button = tall ? texts.stack(column, [buttonRow(tall, u, "#4b2d80")]) : { height: 0, place: () => 0 };
  const gap = 20 * u, k = tall ? Math.min(u, (H * 0.94 - info.height - button.height - 2 * gap) / 344) : u * 1.32, high = 344 * k, top = tall ? cy - (info.height + button.height + 2 * gap + high) / 2 : cy - info.height / 2;
  info.place(tall ? cx : cx - 300 * u, top); button.place(cx, top + info.height + 2 * gap + high);
  const mx = tall ? cx : cx + 280 * u, my = tall ? top + info.height + gap + 170 * k : cy;
  const path: Array<[number, number]> = [[-150, 95.5], [-70, 85], [-61, 5], [68, 24], [63, -12]], lengths = path.slice(1).map(([a, b], i) => Math.hypot(a - path[i][0], b - path[i][1])), total = lengths.reduce((sum, length) => sum + length, 0);
  return { draw(c, t) {
    c.save(); c.translate(mx, my); c.scale(k, k);
    meadow(c, () => {
      c.lineCap = c.lineJoin = "round";
      for (const [width, points] of [[13, [[-180, 20], [-60, 4], [70, 24], [180, 6]]], [15, [[-180, 92], [-20, 78], [180, 100]]], [12, [[-60, 4], [-78, 190]]], [12, [[70, 24], [92, 190]]], [10, [[70, 24], [58, -46]]]] as Array<[number, Array<[number, number]>]>) for (const [line, color] of [[width + 5, "rgba(30,90,80,.16)"], [width, CREAM]] as const) { c.strokeStyle = color; c.lineWidth = line; c.beginPath(); points.forEach((point) => c.lineTo(...point)); c.stroke(); }
      c.fillStyle = "#7cc9ea"; c.beginPath(); c.moveTo(-180, 138); c.quadraticCurveTo(-120, 120, -40, 142); c.quadraticCurveTo(60, 168, 180, 134); c.lineTo(180, 180); c.lineTo(-180, 180); c.fill();
      c.fillStyle = "#e2286a";
      for (let done = 0; done < total * part(t, 0.42, 0.84); done += 11) { let rest = done, i = 0; while (rest > lengths[i]) rest -= lengths[i++]; const f = rest / lengths[i]; c.beginPath(); c.arc(lerp(path[i][0], path[i + 1][0], f), lerp(path[i][1], path[i + 1][1], f), 3.4, 0, TAU); c.fill(); }
    });
    house(c, -128, -8, 42, 46, ["#ffd98a", "#e2286a", "#a3124a"], t, 0.08); tree(c, -88, -14, 13, "#3b9a80", t, 0.12); house(c, -12, -22, 36, 52, ["#ffc3d4", "#b01650", CREAM], t, 0.14); tree(c, 128, -20, 15, "#3b9a80", t, 0.18); tree(c, 150, -14, 11, "#6fb98a", t, 0.2);
    house(c, 63, -14, 74, 62, [CREAM, "#5a3a92", "#ffb154"], t, 0.24);
    const bloom = part(t, 0.78, 0.96); place(c, greens[1], 34, -92, 0.42 * bloom, -2.5, 0.1); place(c, greens[1], 92, -92, 0.42 * bloom, -0.6, 0.1); place(c, flowers.pink, 63, -100, 0.62 * bloom, (1 - bloom) * -2);
    house(c, -126, 66, 38, 40, ["#c9b3f0", "#5a3a92", CREAM], t, 0.2); tree(c, -24, 60, 12, "#3b9a80", t, 0.24); house(c, 14, 64, 40, 34, ["#ffb48f", "#d9501e", CREAM], t, 0.28, true); tree(c, 128, 66, 16, "#4aa583", t, 0.3); tree(c, 44, 126, 11, "#6fb98a", t, 0.34); tree(c, 150, 124, 14, "#3b9a80", t, 0.36); tree(c, -140, 124, 12, "#6fb98a", t, 0.34);
    place(c, flowers.cream, -168, -160, 0.62, 0.3); place(c, roses[0], -132, -172, 0.5, 1); place(c, flowers.white, 170, 168, 0.62, 0.8); place(c, roses[1], 134, 178, 0.46, 2);
    c.restore();
  } };
};

