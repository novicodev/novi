/** Olivo: the stationery of a wedding, sheet over sheet, by the light of a window. */
import { canDraw, drawCover, placePhotos, rowsOf } from "@/invitations/kit/gallery/placed";
import type { Scenes } from "@/invitations/kit/scenes/stage";
import { couple, type WeddingFacts, type WeddingSceneId } from "@/invitations/kit/scenes/wedding";
import { SIGNATURE_ROOM } from "@/invitations/kit/signature/signature";
import { clamp, lerp, measure, part, picture, wrap, type Ink } from "./desk/common";
import { engraving, flat, foil, lay, loose, pressed, ribbon, round, scaleOf, sheet, sprig, type Desk } from "./desk/paper";

const NAME = `"Cormorant Garamond", Georgia, serif`, BODY = `"Manrope", system-ui, sans-serif`;
const INK = "#3f4a37", CREAM = "#f8f1de", GOLD = "#6b4d12", QUIET = "#4f5647", LATE = "#2c3526";
type Align = "left" | "center" | "right";
const font = (size: number) => `italic 500 ${size}px ${NAME}`;
const serif = (size: number, color: string, align: Align = "center", min = 19) => ({ size, min, family: NAME, weight: 500, leading: 1.14, color, align, italic: true });
const plain = (desk: Desk, color: string, align: Align = "center") => ({ size: desk.label, min: 14.5, family: BODY, weight: 500, leading: 1.6, color, align });
const initials = (name: string) => { const { one, two } = couple(name); return two ? [one[0], "&", two[0]] : [one[0]]; };
/** The initials in one line, as a monogram: each letter with its place and size. */
function monogram(name: string, size: number, draw: (word: string, dx: number, size: number) => void) {
  const words = initials(name), sizes = words.map((word) => (word === "&" ? size * 0.72 : size)), widths = words.map((word, i) => measure(word, font(sizes[i])) + size * 0.03); let dx = -widths.reduce((a, b) => a + b, 0) / 2;
  words.forEach((word, i) => { draw(word, dx + widths[i] / 2, sizes[i]); dx += widths[i]; });
}
/** A line of gold with a small olive leaf in the middle, that opens from the center. */
function flourish(c: Ink, x: number, y: number, w: number, t: number, color: string) {
  if (t <= 0) return;
  c.save(); c.strokeStyle = c.fillStyle = color; c.lineWidth = 1.1; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 15, y); c.lineTo(x + s * lerp(15, w / 2, t), y); c.stroke(); c.save(); c.translate(x, y); c.scale(s, 1); c.globalAlpha *= t; c.beginPath(); c.moveTo(0.5, 0); c.quadraticCurveTo(5.5, -4.6, 11, 0); c.quadraticCurveTo(5.5, 4.6, 0.5, 0); c.stroke(); c.restore(); } c.restore();
}
/** The frame of a button that is text of the page. */
function frame(c: Ink, x: number, y: number, w: number, h: number, t: number, color: string, solid = false) {
  if (t <= 0) return;
  c.save(); c.globalAlpha *= t; const dy = 14 * (1 - t); if (solid) { c.fillStyle = color; c.fillRect(x, y + dy, w, h); } else { c.strokeStyle = color; c.lineWidth = 1.2; c.strokeRect(x + 0.6, y + dy + 0.6, w - 1.2, h - 1.2); } c.restore();
}
/** Paper with its own edge that lies on the sheet: a card, or the back of an envelope. */
function card(c: Ink, x: number, y: number, w: number, h: number, sun: number, lift = 1, color = "#fbf7ed") {
  flat(c, x, y, w, h, color, sun, lift); const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(0.02, "rgba(255,255,255,0)"); g.addColorStop(0.985, "rgba(90,80,50,0)"); g.addColorStop(1, "rgba(90,80,50,.16)"); c.fillStyle = g; c.fillRect(x, y, w, h);
}
const push = (c: Ink, x: number, y: number, turn: number, draw: () => void) => { c.save(); c.translate(x, y); c.rotate(turn); draw(); c.restore(); };

/* 1. The names */
const cover = sheet("marfil", "cover", (desk) => {
  const { W, H, full, wide, margin, inner, still, rule } = desk, facts = desk.facts, { one, two, joint } = couple(facts.name);
  const rows = two ? [one, two] : [one], breakName = (name: string) => {
    // The split of a long name that leaves its two lines most alike, so that no word hangs alone.
    const words = name.split(" "), cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
    return cuts.sort((a, b) => Math.max(...a.map((line) => line.length)) - Math.max(...b.map((line) => line.length)))[0] ?? [name];
  };
  let big = Math.min(W * 0.33, H * 0.20, 220), lines = rows, half = 1;
  const tie = () => big * 0.52, linkW = () => (two ? measure(`${joint} `, font(tie())) + big * 0.06 : 0), fits = () => lines.every((line, i) => measure(line, font(big)) + (i === half && two ? linkW() : 0) <= inner);
  while (!fits() && big > W * 0.17) big *= 0.97;
  if (!fits()) { const small = big; lines = rows.flatMap((name) => (measure(name, font(small)) > inner * 0.86 ? breakName(name) : [name])); big = Math.min(W * 0.21, H * 0.115, 150); half = lines.length - (two ? (measure(two, font(small)) > inner * 0.86 ? breakName(two).length : 1) : 0); while (!fits() && big > 24) big *= 0.97; }
  // On a short screen the names give the guest their place, above the branches.
  const near = Boolean(facts.greeting) && !wide && H < 760; if (near) big *= 0.86;
  const step = big * 0.84, top = H * (wide ? 0.44 : 0.40) - (lines.length * step) / 2 - (near ? 20 : 0), under = top + lines.length * step + (near ? 18 : H * 0.045), set = lines.map((line, i) => { const extra = two && i === half ? linkW() : 0, w = measure(line, font(big)) + extra; return { line, x: (W - w) / 2 + extra + (two ? (i < half ? -1 : 1) * Math.min((inner - w) / 2, W * 0.035) : 0), y: top + step * (i + 0.80), link: Boolean(extra) }; });
  desk.place("kicker", margin, top - Math.max(H * 0.095, 56), inner, 40, 0, serif(clamp(W * 0.066, 25, 34), GOLD)); rule("kicker", (time) => part(time, 0.5, 1.5));
  desk.place("when", margin, under, inner, 50, 0, plain(desk, INK)); rule("when", (time) => part(time, 1.6, 2.8));
  if (facts.greeting) { desk.place("guest", wide ? W * 0.34 : margin, under + (near ? 30 : 38), wide ? W * 0.32 : inner, 76, 0, serif(clamp(W * 0.066, 23, 32), GOLD)); rule("guest", (time) => part(time, 1.9, 3.1)); }
  for (const name of ["rama-a", "rama-b"]) picture(name);
  const pad = Math.min(W * 0.042, 26);
  return { settled: 1, draw(c, u, time, sun) {
    c.lineWidth = 1.5; const s = Math.min(W * 0.70, full * 0.36), arrive = still ? 1 : part(time, 0.2, 1.6);
    pressed(c, sun, 0.62, false, () => { sprig(c, loose(W * 1.06, H * 0.06, s, Math.PI + 0.10, -1), s, 1, 3); sprig(c, loose(-W * 0.06, H * 0.115, s * 0.80, -0.42), s * 0.80, 1, 8); if (wide) sprig(c, loose(W * 1.03, full * 0.66, s, Math.PI + 0.5), s, 1, 5); });
    c.strokeStyle = foil(c, pad, pad, W, full, u * 0.6 + time * 0.03); c.globalAlpha = 0.9 * arrive; c.lineWidth = 1.1; c.strokeRect(pad, pad, W - pad * 2, full - pad * 2); c.globalAlpha = 1;
    // The ink takes as the light goes over the names.
    const inked = still ? 1 : part(time, 0.5, 2.4), sweep = c.createLinearGradient(margin, 0, W - margin, H * 0.12), at = lerp(-0.3, 1.02, inked); for (const [stop, alpha] of [[at, 1], [at + 0.28, 0]] as const) sweep.addColorStop(clamp(stop), `rgba(63,74,55,${alpha})`);
    c.textAlign = "left"; c.textBaseline = "alphabetic"; c.font = font(big); const write = () => set.forEach(({ line, x, y }) => c.fillText(line, x, y));
    pressed(c, sun, 0.8, false, write); c.fillStyle = inked >= 1 ? INK : sweep; write();
    const link = set.find((line) => line.link); if (link) { const size = tie(), w = linkW(), x = link.x - w, y = link.y - big * 0.02; c.font = font(size); pressed(c, sun, 0.5, false, () => c.fillText(joint, x, y)); c.globalAlpha = still ? 1 : part(time, 1.4, 2.4); c.fillStyle = foil(c, x, y - size, w * 1.4, size * 1.2, u * 0.7 + time * 0.05); c.fillText(joint, x, y); c.globalAlpha = 1; }
    const long = wide ? Math.min(W * 0.36, full * 0.62) : Math.min(W * 1.10, full * 0.62), slide = (1 - arrive) * 26;
    lay(c, "rama-b", { x: (wide ? W * 0.98 : W * 1.06) + slide, y: full * (wide ? 0.99 : 0.985), w: long * 0.80, turn: wide ? -2.62 : -2.80, flip: true, light: arrive }, sun);
    lay(c, "rama-a", { x: -W * (wide ? 0.02 : 0.08) - slide, y: full * (wide ? 0.96 : 0.945), w: long, turn: wide ? -0.20 : -0.24, light: arrive, lift: 1.2 }, sun);
    return time < 3;
  } };
});

/* 2. The message */
const message = sheet("marfil", "message", (desk) => {
  const { W, H, full, wide, inner, place, still, text } = desk, facts = desk.facts, w = Math.min(inner, 640), x = (W - w) / 2, image = desk.photo;
  desk.hide(image);
  const say = clamp(W * 0.080, 30, 50), long = facts.message.length > 150, crest = image ? 0 : clamp(H * 0.17, 90, 150);
  const print = image ? { w: Math.min(W * (long ? 0.46 : 0.60), H * (long ? 0.28 : 0.40) * 0.8, 380), h: 0 } : null; if (print) print.h = print.w * 1.25;
  const head = print ? H * 0.085 + print.h + 28 : H * 0.085 + crest, room = H * 0.90 - head;
  let y = head + H * 0.03; y += place("message", x, y, w, room * (text("hosts") ? 0.66 : 0.86), 0.55, { ...serif(say, INK, "center", 20), leading: 1.16 });
  const line = y + H * 0.032; y = line + H * 0.026; if (text("hosts")) y += place("hosts", x, y, w, H * 0.92 - y, 0.72, plain(desk, QUIET));
  const low = y;
  return { draw(c, u, time, sun) {
    const t = still ? 1 : part(u, 0.45, 1.25), shine = u * 0.45 + time * 0.03;
    if (print) {
      const py = H * 0.085, gold = foil(c, 0, py, W, print.h, shine); c.strokeStyle = gold; c.lineWidth = 1.4;
      sprig(c, loose(W * 0.5, py + print.h * 0.80, Math.min(W * 0.62, 420), -0.45), Math.min(W * 0.62, 420), t * 1.1, 5); sprig(c, loose(W * 0.5, py + print.h * 0.80, Math.min(W * 0.62, 420), Math.PI + 0.45, -1), Math.min(W * 0.62, 420), t * 1.1, 9);
      push(c, W / 2, py + print.h / 2 + 30 * (1 - t), lerp(-0.09, -0.028, t), () => { c.globalAlpha = clamp(t * 2.4); photo(c, image, -print.w / 2, -print.h / 2, print.w, print.h, sun, FOCUS[facts.focus]); });
    } else {
      // The crest: the initials inside two branches of gold.
      const r = crest / 2, cy = H * 0.085 + r * 0.92; c.strokeStyle = foil(c, W / 2 - r, cy - r, crest, crest, shine); c.lineWidth = 1.25; sprig(c, round(W / 2, cy, r * 0.94, r * 0.90, 1), r * 1.5, t * 1.1, 5, 13); sprig(c, round(W / 2, cy, r * 0.94, r * 0.90, -1), r * 1.5, t * 1.1, 9, 13);
      c.save(); c.textAlign = "center"; c.textBaseline = "alphabetic"; c.globalAlpha = part(u, 0.6, 1); monogram(facts.name, r * 0.80, (word, dx, size) => { c.font = font(size); pressed(c, sun, 0.8, false, () => c.fillText(word, W / 2 + dx, cy + r * 0.24)); c.fillStyle = INK; c.fillText(word, W / 2 + dx, cy + r * 0.24); }); c.restore();
    }
    if (facts.hosts && facts.message) flourish(c, W / 2, line, Math.min(inner * 0.62, 300), part(u, 0.7, 1.15), "#a58546");
    // The branch takes the space that the words leave.
    const free = full - low; if (free > 90) { const size = wide ? Math.min(W * 0.36, 520) : clamp(free * 1.9, W * 0.5, W * 1.02); lay(c, "rama-b", { x: W * (wide ? 1.01 : 1.05) + 30 * (1 - t), y: full - free * (wide ? 0.05 : 0.10), w: size, turn: Math.PI + 0.20, flip: true, light: clamp(t * 2) }, sun); }
  } };
});
const FOCUS = { top: 0.05, center: 0.4, bottom: 0.9 };
const prints = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
/** The photo at the size it is shown, reduced only once: a big photo in each frame is too much for a simple phone. */
function printed(image: HTMLImageElement, w: number, h: number, k: number, focus: number) {
  let print = prints.get(image); const pw = Math.round(w * k), ph = Math.round(h * k);
  if (!print || print.width !== pw || print.height !== ph) { print = document.createElement("canvas"); print.width = pw; print.height = ph; const c = print.getContext("2d")!; c.imageSmoothingQuality = "high"; drawCover(c, image, 0, 0, pw, ph, focus); prints.set(image, print); }
  return print;
}
/** A photo printed with its white border. One that did not load stays as blank paper. */
function photo(c: Ink, image: HTMLImageElement | null, x: number, y: number, w: number, h: number, sun: number, focus = 0.25) {
  const b = Math.max(6, w * 0.045); card(c, x, y, w, h, sun, 1, "#fffdf8"); c.fillStyle = "#d9d2c0"; c.fillRect(x + b, y + b, w - b * 2, h - b * 2);
  if (image && canDraw(image)) c.drawImage(printed(image, w - b * 2, h - b * 2, scaleOf(c), focus), x + b, y + b, w - b * 2, h - b * 2);
}

/* 3. The story */
const story = sheet("salvia", "story", (desk) => {
  const { W, H, full, wide, inner, margin, place, still } = desk, facts = desk.facts, column = wide ? inner * 0.46 : inner, x = margin, align: Align = wide ? "left" : "center";
  const top = H * (wide ? 0.16 : 0.095), title = place("title", x, top, column, 70, 0.45, serif(clamp(W * 0.105, 38, 60), LATE, align)), start = top + title + H * 0.045, long = facts.story.length > 260;
  const tall = place("story", x, start, column, H * (wide ? 0.66 : long ? 0.66 : 0.38), 0.6, { ...serif(clamp(W * 0.060, 22, 28), LATE, align, 18.5), leading: 1.28 }), end = start + tall;
  return { draw(c, u) {
    const t = still ? 1 : part(u, 0.55, 1.35), room = full - end, asp = 692 / 973, w = wide ? inner * 0.56 : Math.min(W * 1.04, (room * 0.92) / asp, 620), shown = w * asp;
    flourish(c, wide ? x + 90 : W / 2, top + title + H * 0.018, wide ? 180 : Math.min(inner * 0.62, 300), part(u, 0.55, 1), "#6f6a35");
    if (w > W * 0.34) engraving(c, "banca", LATE, wide ? W - margin - w * 0.94 : (W - w) / 2 + w * 0.02, wide ? (full - shown) * 0.55 : full - shown - Math.max(0, (room - shown) * 0.22) - full * 0.01, w, t);
  } };
});

/* 4. The date */
const date = sheet("olivo", "date", (desk) => {
  const { W, H, margin, inner, place, still, label } = desk, facts = desk.facts, word = String(facts.day);
  const size = Math.min(W * 0.60, H * 0.36, 400), w = measure(word, font(size)), cy = H * 0.40, r = Math.min(W * 0.43, H * 0.265, 330), probe = document.createElement("canvas").getContext("2d")!; probe.font = font(size); const { actualBoundingBoxAscent: up = size * 0.4, actualBoundingBoxDescent: down = size * 0.24 } = probe.measureText(word), y = cy + (up - down) / 2;
  place("weekday", margin, H * 0.075, inner, 60, 0.45, serif(clamp(W * 0.085, 32, 46), CREAM)); place("month", margin, cy + r * 1.06 + H * 0.012, inner, 60, 0.7, serif(clamp(W * 0.085, 32, 46), CREAM));
  const clock = { y: H * 0.905, size: clamp(W * 0.098, 34, 52), w: Math.min(inner, 540) };
  return { draw(c, u, _time, sun) {
    const t = still ? 1 : part(u, 0.45, 1.35); c.strokeStyle = foil(c, W / 2 - r, cy - r, r * 2, r * 2, 0.2 + u * 0.5); c.lineWidth = 1.35; sprig(c, round(W / 2, cy, r, r, 1, 0.04, 0.90), r * 1.02, t * 1.1, 5, 23); sprig(c, round(W / 2, cy, r, r, -1, 0.04, 0.90), r * 1.02, t * 1.1, 9, 23);
    c.textAlign = "left"; c.textBaseline = "alphabetic"; c.font = font(size); const x = (W - w) / 2; pressed(c, sun, 1, true, () => c.fillText(word, x, y)); c.fillStyle = foil(c, x, y - size * 0.66, w, size * 0.7, still ? 0.42 : u * 0.62 - 0.12); c.fillText(word, x, y);
    if (!facts.countdown) return;
    const on = still ? 1 : part(u, 0.75, 1.05), left = Math.max(0, new Date(facts.start).getTime() - Date.now()) / 1000, units = [[left / 86400, "días"], [(left / 3600) % 24, "horas"], [(left / 60) % 60, "minutos"], [left % 60, "segundos"]] as const, x0 = (W - clock.w) / 2, cell = clock.w / 4;
    c.globalAlpha = on; c.textAlign = "center"; c.strokeStyle = "rgba(248,241,222,.38)"; c.lineWidth = 1; units.forEach(([value, name], i) => { if (i) { c.beginPath(); c.moveTo(x0 + cell * i, clock.y - clock.size); c.lineTo(x0 + cell * i, clock.y + label * 0.5 + clock.size * 0.14); c.stroke(); } c.fillStyle = CREAM; c.font = font(clock.size); c.fillText(String(Math.floor(value)), x0 + cell * (i + 0.5), clock.y - clock.size * 0.22); c.font = `500 ${Math.min(label, cell * 0.185)}px ${BODY}`; c.fillText(name, x0 + cell * (i + 0.5), clock.y + label * 0.72 + clock.size * 0.14); }); c.globalAlpha = 1;
  } };
});

/* 5 and 6. The places: what is told, and an engraving of it */
const SIZE = { capilla: 735 / 919, arco: 671 / 934, mesa: 773 / 936 };
const venue = (key: "ceremony" | "reception") => sheet("marfil", key, (desk) => {
  const { W, H, full, wide, inner, margin, place: put, still, text, label } = desk, facts = desk.facts, name = key === "reception" ? "mesa" : facts.ceremonyType === "civil" ? "arco" : "capilla", asp = SIZE[name];
  const column = wide ? inner * 0.40 : inner, right = wide && key === "reception", x = right ? W - margin - column : margin, align: Align = wide ? "left" : "center", mid = wide ? x : W / 2;
  let y = H * (wide ? 0.20 : 0.080); y += put("title", x, y, column, 40, 0.45, serif(clamp(W * 0.066, 25, 32), GOLD, align)) + 2;
  y += put("hour", x, y, column, 90, 0.5, serif(clamp(W * 0.165, 54, 84), INK, align)) + H * 0.004; const line = y + H * 0.012; y = line + H * 0.022;
  y += put("place", x, y, column, H * 0.15, 0.58, serif(clamp(W * 0.072, 27, 36), INK, align, 21)) + 5; y += put("address", x, y, column, H * 0.14, 0.62, plain(desk, QUIET, align)) + H * 0.020;
  const button = text("link") ? { x: wide ? x : (W - 158) / 2, y, w: 158, h: 46 } : null; if (button) { put("link", button.x, button.y, button.w, button.h, 0.7, { ...plain(desk, INK), size: Math.min(16, label), leading: 46 / Math.min(16, label) }); y += 46; }
  const end = y;
  return { draw(c, u, _time, sun) {
    const room = full - end, w = wide ? inner * 0.60 : Math.min(W * 1.02, (room * 1.0) / asp, 660), shown = w * asp, ix = wide ? (right ? margin - inner * 0.04 : W - margin - w + inner * 0.04) : (W - w) / 2, iy = wide ? (full - shown) / 2 : end + Math.max(6, (room - shown) * 0.74), t = still ? 1 : part(u, 0.5, 1.4);
    if (w > W * 0.34) { c.save(); c.globalAlpha = 0.9; engraving(c, name, "#ffffff", ix + lerp(0.8, -0.8, sun), iy + 1.2, w, t); c.restore(); engraving(c, name, INK, ix, iy, w, t); }
    flourish(c, wide ? mid + 75 : mid, line, wide ? 150 : Math.min(inner * 0.5, 240), part(u, 0.55, 1), "#a58546"); if (button) frame(c, button.x, button.y, button.w, button.h, still ? 1 : part(u, 0.7, 0.98), "#a58546");
  } };
});

/* 7. The photos, printed and left on the desk */
const tilt = [-0.05, 0.04, -0.025, 0.055, 0.03, -0.045, 0.025, -0.03];
const gallery = sheet("olivo", "gallery", (desk) => {
  const { W, H, full, wide, margin, inner, place, still, stage, style } = desk, head = place("title", margin, H * 0.075, inner, 50, 0.45, serif(clamp(W * 0.105, 38, 54), CREAM));
  let arrived = false;
  const photos = placePhotos(stage, () => { arrived = true; }), rows = rowsOf(photos.length, !wide), top = H * 0.075 + head + H * 0.035, tallAll = H * 0.955 - top;
  const list = photos.map(({ button, image }, i) => { let row = 0, before = 0; while (i >= before + rows[row]) before += rows[row++]; const n = rows[row], rowH = tallAll / rows.length, w = Math.min(rowH * 1.06 * 0.8, (W * 0.95) / Math.max(n, rows.length > 1 && !wide ? 1.35 : 1.1), wide ? 330 : 400), h = w * 1.25, span = Math.min((W * 0.92 - w) / Math.max(1, n - 1), w * 1.03), k = i - before - (n - 1) / 2; return { button, image, x: W / 2 + k * span + (n === 1 && rows.length > 1 && !wide ? (row % 2 ? 0.10 : -0.10) * W : 0), y: top + rowH * (row + 0.5) + k * 10, w, h, turn: tilt[i % tilt.length] }; });
  list.forEach(({ button, x, y, w, h, turn }, i) => style(button, { left: `${x - w / 2}px`, top: `${y - h / 2}px`, width: `${w}px`, height: `${h}px`, transform: `rotate(${turn}rad)`, zIndex: String(3 + (i % 2)) }));
  return { settled: 0.98 + photos.length * 0.09, draw(c, u, _time, sun) {
    lay(c, "rama-a", { x: W * 1.05, y: full * 0.10, w: Math.min(W * 0.72, 520), turn: Math.PI - 0.62, light: part(u, 0.4, 0.8) }, sun);
    list.forEach(({ image, x, y, w, h, turn }, i) => { const from = 0.55 + i * 0.09, t = still ? 1 : part(u, from, from + 0.42); if (t <= 0) return; push(c, x + (1 - t) * W * 0.35 * (i % 2 ? 1 : -1), y + (1 - t) * H * 0.5, turn + (1 - t) * (i % 2 ? 0.5 : -0.5), () => { c.globalAlpha = clamp(t * 3); photo(c, image, -w / 2, -h / 2, w, h, sun); c.globalAlpha = 1; }); });
    // One more frame each time a photo arrives.
    const again = arrived; arrived = false; return again;
  } };
});

/* 8. What to wear, and the colors that are taken: silk of each one */
const dress = sheet("marfil", "dress", (desk) => {
  const { W, H, full, wide, margin, inner, place, still, text } = desk, facts = desk.facts, known = facts.colors?.known ?? [], has = Boolean(facts.dress && (text("code") || text("note")));
  let y = H * (facts.colors ? 0.080 : 0.13); y += place("title", margin, y, inner, 40, 0.45, serif(clamp(W * 0.066, 25, 32), GOLD));
  y += place("code", margin, y, inner, 100, 0.5, serif(clamp(W * 0.165, 54, 84), INK)); const line = y + H * 0.016; if (text("note")) y = line + H * 0.018 + place("note", margin + inner * 0.05, line + H * 0.018, inner * 0.90, H * 0.15, 0.58, plain(desk, QUIET)); else y = line;
  y += H * (has ? 0.045 : 0.02); y += place("colors", margin, y, inner, 60, 0.65, serif(clamp(W * 0.066, 25, 32), GOLD, "center", 21)) + H * 0.02;
  if (text("written")) y += place("written", margin, y, inner, H * 0.15, 0.7, serif(clamp(W * 0.085, 30, 40), INK, "center", 20));
  const start = y, gap = known.length ? Math.min((H * 0.955 - start) / known.length, 92) : 0, band = Math.min(gap * 0.90, 66), foot = start + gap * known.length, left = wide ? W * 0.5 : margin + inner * 0.36, size = clamp(gap * 0.40, 19, 27);
  known.forEach((_, i) => place(`color${i}`, wide ? W * 0.28 : margin, start + gap * (i + 0.5) - size * 0.62, wide ? W * 0.20 : inner * 0.35, 40, 0.75 + i * 0.05, { ...serif(size, INK, wide ? "right" : "left", 17), leading: 1.2 }));
  return { settled: Math.max(1.4, 1.14 + known.length * 0.06), draw(c, u, _time, sun) {
    if (has) flourish(c, W / 2, line, Math.min(inner * 0.5, 240), part(u, 0.55, 1), "#a58546");
    known.forEach(({ hex }, i) => { const t = still ? 1 : part(u, 0.72 + i * 0.06, 1.18 + i * 0.06), long = W - left + 8; if (t > 0) ribbon(c, hex, left + (1 - t) * (W - left + 40), start + gap * (i + 0.5), long, sun, clamp(long / (band * 7.1), 0.4, 1), i % 2 === 1, band); });
    if (known.length && full - foot > 130) { const t = still ? 1 : part(u, 0.8, 1.3); lay(c, "rama-a", { x: -W * 0.06 - 26 * (1 - t), y: full * 0.965, w: Math.min(W * 0.98, (full - foot) * 2.1, 560), turn: -0.14, light: t }, sun); }
    if (!known.length) { const t = still ? 1 : part(u, 0.6, 1.2), at = Math.max(y + H * 0.14, full * (wide ? 0.74 : 0.66)), long = Math.min(W * 1.12, 640); c.save(); c.translate(W / 2, at); c.rotate(-0.10); c.translate(-W / 2, -at); ribbon(c, "#a9b294", -30 + (1 - t) * W, at + 14, W * 1.2, sun, 1, false, Math.min(W * 0.17, 96)); c.restore(); lay(c, "rama-a", { x: (W - long) / 2 - 24 * (1 - t), y: at + long * 0.10, w: long, turn: -0.10, light: t, lift: 1.3 }, sun); }
  } };
});

/* 9. The gifts: envelopes that fall, or parcels */
const TONES = ["#f4ecd9", "#c3ccb2", "#e6d8b8", "#fbf6ea", "#a9b48f", "#ece1c6", "#d5dcc6", "#f4ecd9", "#c3ccb2", "#efe5cd"];
const folded = new Map<string, HTMLCanvasElement>();
/** The back or the front of an envelope, drawn once for each tone. */
function envelopeOf(tone: string, back: boolean, size: number) {
  const key = `${tone} ${back} ${size}`, wax = picture("sello"), kept = folded.get(key); if (kept) return kept;
  const canvas = document.createElement("canvas"), w = size, h = size * 0.66, line = Math.max(1, size / 190); canvas.width = Math.ceil(w); canvas.height = Math.ceil(h); const c = canvas.getContext("2d")!; c.fillStyle = tone; c.fillRect(0, 0, w, h); c.translate(w / 2, h / 2); c.lineWidth = line;
  if (!back) { c.strokeStyle = "rgba(70,62,36,.30)"; c.strokeRect(-w / 2 + w * 0.05, -h / 2 + w * 0.05, w * 0.90, h - w * 0.10); }
  else {
    c.strokeStyle = "rgba(70,62,36,.28)"; c.beginPath(); c.moveTo(-w / 2, h / 2); c.lineTo(-w * 0.05, h * 0.02); c.moveTo(w / 2, h / 2); c.lineTo(w * 0.05, h * 0.02); c.stroke();
    c.save(); c.shadowColor = "rgba(40,36,20,.35)"; c.shadowBlur = 6 * line; c.shadowOffsetY = 2 * line; c.fillStyle = tone; c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2); c.lineTo(w * 0.04, h * 0.10); c.quadraticCurveTo(0, h * 0.14, -w * 0.04, h * 0.10); c.closePath(); c.fill(); c.restore();
    const s = w * 0.23; if (wax) c.drawImage(wax, -s / 2, h * 0.05 - s / 2, s, s);
  }
  if (wax) folded.set(key, canvas);
  return canvas;
}
function envelope(c: Ink, x: number, y: number, w: number, turn: number, tone: string, lift: number, sun: number, back: boolean) {
  const h = w * 0.66, face = envelopeOf(tone, back, 560); push(c, x, y, turn, () => { flat(c, -w / 2, -h / 2, w, h, tone, sun, 0.6 + lift); c.drawImage(face, -w / 2, -h / 2, w, h); });
}
function parcel(c: Ink, x: number, y: number, w: number, h: number, turn: number, tone: string, silk: string, sun: number) {
  push(c, x, y, turn, () => {
    flat(c, -w / 2, -h / 2, w, h, tone, sun, 1.8); c.strokeStyle = "rgba(60,54,32,.20)"; c.lineWidth = 1; c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(-w / 2 + h * 0.13, -h * 0.36); c.moveTo(-w / 2, h / 2); c.lineTo(-w / 2 + h * 0.13, h * 0.36); c.moveTo(w / 2, -h / 2); c.lineTo(w / 2 - h * 0.13, -h * 0.36); c.moveTo(w / 2, h / 2); c.lineTo(w / 2 - h * 0.13, h * 0.36); c.stroke();
    c.save(); c.beginPath(); c.rect(-w / 2, -h / 2, w, h); c.clip(); const long = Math.max(w, h) * 1.25; ribbon(c, silk, -w / 2 - long * 0.12, 0, long, sun, 0.9); c.rotate(Math.PI / 2); ribbon(c, silk, -h / 2 - long * 0.12, w * 0.10, long, sun, 0.9); c.restore();
  });
}
const gifts = sheet("olivo", "gifts", (desk) => {
  const { W, H, full, wide, inner, place, still, text, label } = desk, facts = desk.facts, cash = facts.gifts?.mode === "cash_envelopes", w = Math.min(inner, 620), x = (W - w) / 2;
  let y = H * 0.095; const when = 0.45;
  y += place("title", x, y, w, H * 0.16, when, serif(clamp(W * 0.115, 42, 64), CREAM)); const line = y + H * 0.018; y = line + H * 0.026; y += place("details", x, y, w, H * 0.24, when + 0.12, { ...plain(desk, CREAM), size: label * 1.03 }) + H * 0.025;
  const button = text("link") ? { x: (W - 168) / 2, y, w: 168, h: 48 } : null; if (button) { place("link", button.x, y, 168, 48, 0.7, { ...plain(desk, CREAM), size: 16, leading: 3 }); y += 48; }
  const low = y + H * 0.02, floor = full, size = wide ? 200 : Math.min(W * 0.46, 210), n = wide ? 15 : 12, noise = (i: number) => { const v = Math.sin(i * 127.1 + 4.7) * 43758.5; return v - Math.floor(v); };
  const pile = Array.from({ length: n }, (_, i) => { const row = i < Math.ceil(n * 0.45) ? 0 : i < Math.ceil(n * 0.8) ? 1 : 2, count = [Math.ceil(n * 0.45), Math.ceil(n * 0.8) - Math.ceil(n * 0.45), n - Math.ceil(n * 0.8)][row], k = i - [0, Math.ceil(n * 0.45), Math.ceil(n * 0.8)][row]; return { x: W * lerp(0.08 + row * 0.10, 0.92 - row * 0.10, count > 1 ? k / (count - 1) : 0.5) + (noise(i) - 0.5) * 30, y: floor - size * (0.20 + row * clamp((floor - low - size * 0.95) / size / 2, 0.22, 0.62)) + (noise(i + 9) - 0.5) * 18, turn: (noise(i + 20) - 0.5) * 0.95, back: noise(i + 31) > 0.30 }; });
  return { draw(c, u, _time, sun) {
    flourish(c, W / 2, line, Math.min(w * 0.6, 280), still ? 1 : part(u, when + 0.05, when + 0.45), "#d3ae62"); if (button) frame(c, button.x, button.y, button.w, button.h, still ? 1 : part(u, 0.7, 0.98), "#d3ae62");
    // Seen from above, what falls comes from nearer the eye: larger, and with its shadow far away.
    if (cash) pile.forEach((one, i) => { const from = 0.40 + (i / n) * 0.62, t = still ? 1 : clamp((u - from) / 0.30), fall = 1 - (1 - t) ** 2.4; if (t > 0) { c.save(); c.globalAlpha = clamp(t * 3.2); envelope(c, one.x + (1 - fall) * (i % 2 ? 46 : -46), one.y - (1 - fall) * size * 0.45, size * lerp(1.42, 1, fall), one.turn + (1 - fall) * (i % 2 ? 0.55 : -0.55), TONES[i % TONES.length], (1 - fall) * 2.6, sun, one.back); c.restore(); } });
    else {
      const room = full - low, k = Math.min(1, room / 330) * (wide ? 1.25 : 1), t = [0.55, 0.68, 0.80].map((from) => (still ? 1 : part(u, from, from + 0.45))), up = (one: number) => (1 - one) * full * 0.5, base = full - Math.max(0, room - 330 * k) * 0.35;
      if (t[0] > 0) parcel(c, W / 2 - 62 * k, base - 120 * k + up(t[0]), 218 * k, 168 * k, -0.10, "#ece1c6", "#8f9b74", sun); if (t[1] > 0) parcel(c, W / 2 + 92 * k, base - 96 * k + up(t[1]), 142 * k, 142 * k, 0.16, "#b9c3a5", "#f3ead4", sun); if (t[2] > 0) { parcel(c, W / 2 + 34 * k, base - 204 * k + up(t[2]), 128 * k, 88 * k, 0.05, "#f8f2e2", "#c8a45c", sun); lay(c, "rama-b", { x: W / 2 - 40 * k, y: base - 184 * k + up(t[2]), w: 176 * k, turn: -0.18 }, sun); }
    }
  } };
});

/* 10. What they should know: a card under a ribbon */
const note = sheet("salvia", "note", (desk) => {
  const { W, H, full, place, still, text } = desk, w = Math.min(W * 0.86, 560), x = (W - w) / 2, pad = w * 0.09, font_ = { ...plain(desk, INK), leading: 1.62 }, words = (key: string) => (text(key) ? wrap(text(key)!.textContent ?? "", `500 ${desk.label}px ${BODY}`, w - pad * 2).lines * desk.label * 1.62 : 0), band = clamp(H * 0.075, 48, 64), titleH = clamp(W * 0.092, 34, 46);
  const kids = words("children"), more = words("note"), h = Math.max(H * 0.36, band * 1.9 + titleH * 1.3 + (kids ? kids + 26 : 0) + (more ? more + 26 : 0) + pad * 1.2 + 24), top = Math.max(H * 0.10, (H - h) * 0.42), silk = top + band * 0.95;
  let y = silk + band * 0.95; y += place("title", x + pad, y + 6, w - pad * 2, titleH * 1.4, 0.6, serif(titleH, INK)) + 24; const line = kids && more ? y + kids + 20 : 0;
  if (kids) y += place("children", x + pad, y, w - pad * 2, h, 0.7, font_) + 40; if (more) place("note", x + pad, y, w - pad * 2, h, 0.75, font_);
  return { draw(c, u, _time, sun) {
    const t = still ? 1 : part(u, 0.35, 1), t2 = still ? 1 : part(u, 0.6, 1.2), long = Math.min(W * 0.94, 520); push(c, W / 2, top + h / 2 + (1 - t) * 40, (1 - t) * 0.05, () => { card(c, -w / 2, -h / 2, w, h, sun, 1.4); c.strokeStyle = foil(c, -w / 2, -h / 2, w, h, u * 0.5); c.lineWidth = 1; c.strokeRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20); });
    if (line) flourish(c, W / 2, line, 120, part(u, 0.75, 1.1), "#a58546");
    c.save(); c.beginPath(); c.rect(x - 1.5, 0, w + 3, full); c.clip(); ribbon(c, "#8b9770", x - w * 0.14 + (1 - t2) * w * 1.2, silk, w * 1.16, sun, 1, false, band * 0.86); c.restore(); lay(c, "rama-b", { x: W * 0.5 - long * 0.50, y: silk + long * 0.055, w: long, turn: -0.13, light: t2 }, sun);
    if (full - top - h > 120) lay(c, "rama-a", { x: W * 1.05, y: full * 0.985, w: Math.min(W * 0.95, 560), turn: Math.PI + 0.10, flip: true, light: t2 }, sun);
  } };
});

/* 11. The answer: the card goes into its envelope, and the seal closes it */
const CLOSING = 2.6;
const rsvp = sheet("marfil", "rsvp", (desk) => {
  const { W, H, full, place, rule, still, text, style, signature } = desk, facts = desk.facts, w = Math.min(W * 0.93, 620), x = (W - w) / 2, h = Math.min(w * 0.64, full * 0.31), below = Math.max(full * 0.035, (full - H) * 0.55, signature ? SIGNATURE_ROOM : 0), hinge = full - h - below, cw = w * 0.88, cx = (W - cw) / 2, cardTop = H * 0.075, tip = h * 0.60, seal = clamp(h * 0.26, 40, 66), inside = cw * 0.86, ix = (W - inside) / 2;
  // Under the envelope, halfway to the edge.
  style(signature, { paddingBottom: `${below / 2 - 9}px` });
  // It closes when someone answers, and opens again, the same way back, to change the answer.
  let closed = false, turnedAt = -CLOSING, coming = true;
  const since = (time: number, a: number, b: number) => { const t = still ? CLOSING : clamp(time - turnedAt, 0, CLOSING); return part(closed ? t : CLOSING - t, a, b); };
  const away = (time: number) => 1 - since(time, 0, 0.35), drop = (time: number) => since(time, 0.25, 1.15) * (hinge - cardTop + h * 0.10);
  const field = text("field"), room = hinge - cardTop, tight = room < 350, air = clamp((room - 330) / 170), at = clamp(W * 0.108, 36, 58), small = { ...plain(desk, QUIET), size: 15.5, leading: 1.4 };
  let y = cardTop + (facts.rsvp ? lerp(20, 44, air) : room * 0.30);
  y += place("title", ix, y, inside, 80, 0, { ...serif(at, INK), leading: 1.05 }) + lerp(4, 12, air); y += place("deadline", ix, y, inside, 50, 0, small) + place("see", ix, y, inside, 50, 0, serif(24, GOLD)) + lerp(4, 16, air); const leaf = y; y += lerp(8, 30, air);
  const bw = Math.min(inside, 330), bx = (W - bw) / 2, bh = tight ? 44 : 50, gap = lerp(8, 14, air), frames: Array<{ y: number; solid?: boolean }> = [];
  if (field) {
    y += place("status", bx, y, bw, 24, 0, { ...small, color: INK }) + 6; style(field, { position: "absolute", left: `${bx}px`, top: `${y}px`, width: `${bw}px`, height: `${bh}px`, zIndex: "3" }); frames.push({ y }); y += bh + gap;
    for (const key of ["yes", "no"] as const) { const solid = key === "yes"; place(key, bx, y, bw, bh, 0, { ...plain(desk, solid ? CREAM : INK), size: 16.5, leading: bh / 16.5 }); frames.push({ y, solid }); y += bh + gap; }
  }
  if (text("novi")) style(text("novi"), { position: "absolute", left: `${ix}px`, top: `${y}px`, width: `${inside}px`, maxHeight: `${hinge - y - 8}px`, overflowY: "auto", zIndex: "3" });
  for (const key of ["title", "deadline", "status", "field", "yes", "no", "novi"]) rule(key, away, (time) => drop(time) * 0.4);
  // What is read once it is closed, inside a wreath.
  const ring = Math.min(W * 0.41, H * 0.25, 300), within = Math.min(inside, ring * 1.42), cy = H * 0.275, big = clamp(W * 0.100, 34, 54), less = clamp(W * 0.064, 23, 31), rows = (key: string, size: number) => wrap(text(key)?.textContent ?? "", font(size), within).lines * size * 1.14;
  const thanks = rows("thanks", big), until = rows("until", less), sorry = rows("sorry", big), under = cy + ring + H * 0.025;
  place("thanks", (W - within) / 2, cy - (thanks + 8 + until) / 2, within, 200, 0, serif(big, INK)); place("until", (W - within) / 2, cy - (thanks + 8 + until) / 2 + thanks + 8, within, 120, 0, serif(less, GOLD)); place("sorry", (W - within) / 2, cy - sorry / 2, within, 200, 0, serif(big, INK));
  // To send it by WhatsApp there is a button, because the answer does not count until the message is sent. Kept by Novi, it is already saved.
  const line = tight ? 42 : 46, option = { ...small, leading: line / 15.5 }, sent = text("send") ? line + 8 : 0, last = under + sent;
  place("send", (W - 220) / 2, under, 220, line, 0, { ...option, color: CREAM }); place("again", (W - 220) / 2, last, 220, line, 0, { ...option, color: INK });
  rule("thanks", (time) => (coming ? since(time, 1.5, 2.2) : 0)); rule("until", (time) => (coming ? since(time, 1.8, 2.5) : 0)); rule("sorry", (time) => (coming ? 0 : since(time, 1.5, 2.2)));
  for (const key of ["send", "again"]) rule(key, (time) => since(time, 1.9, CLOSING));
  const again = text("again"), open = () => { closed = false; turnedAt = desk.now(); desk.redraw(); };
  again?.addEventListener("click", open);
  return {
    // It is ready from the start: it only changes when someone answers.
    settled: 0,
    reply(answer, time) { closed = true; turnedAt = answer.settled ? time - CLOSING : time; coming = answer.coming; },
    leave: () => again?.removeEventListener("click", open),
    draw(c, u, time, sun) {
      const go = drop(time), close = since(time, 1.0, 1.7), E = "rgb(188,197,175)", E2 = "rgb(200,208,187)"; c.save();
      const done = since(time, 1.5, 2.4); if (done > 0) { c.strokeStyle = foil(c, 0, 0, W, H * 0.5, 0.2); c.lineWidth = 1.35; for (const s of [1, -1] as const) sprig(c, round(W / 2, cy, ring, ring * 0.96, s, 0.04, 0.88), ring, done * 1.1, s > 0 ? 5 : 9, 21); }
      lay(c, "rama-a", { x: W * 1.04, y: full * 0.30, w: Math.min(W * 0.8, 520), turn: Math.PI - 0.9, light: 1 - since(time, 1.2, 1.8) }, sun);
      flat(c, x, hinge, w, h, "#7f8a6b", sun, 1.7);
      // The flap, open: its lining shows. Closing, it turns over its fold.
      const flap = (k: number, fill: string) => { c.beginPath(); c.moveTo(x, hinge); c.lineTo(x + w, hinge); c.lineTo(W / 2 + 22, hinge + tip * k - 12 * Math.sign(k)); c.quadraticCurveTo(W / 2, hinge + tip * k, W / 2 - 22, hinge + tip * k - 12 * Math.sign(k)); c.closePath(); c.fillStyle = fill; c.fill(); }, turned = Math.cos(Math.PI * close);
      if (turned > 0) { c.save(); flap(-1.25 * turned, E2); flap(-1.25 * turned * 0.93, "#58634a"); c.clip(); c.strokeStyle = "rgba(233,214,160,.55)"; c.lineWidth = 1; for (let i = 0; i < 6; i++) sprig(c, loose(x + w * (0.02 + i * 0.17), hinge - tip * 0.02, w * 0.26, -1.15 + (i % 2) * 0.5, i % 2 ? 1 : -1), w * 0.26, 1, 5 + i, 11); c.restore(); }
      if (go < hinge - cardTop + h * 0.05) {
        c.save(); c.beginPath(); c.rect(0, -full, W, full + hinge + h - 4); c.clip(); const at = cardTop + go, t = away(time); card(c, cx, at, cw, hinge + h * 0.5 - cardTop, sun, 1); c.strokeStyle = foil(c, cx, at, cw, hinge - cardTop, u * 0.5 + 0.2); c.lineWidth = 1; c.strokeRect(cx + 9, at + 9, cw - 18, hinge + h * 0.5 - cardTop);
        if (air > 0.2) flourish(c, W / 2, leaf + go * 0.4, 170, t, "#a58546"); for (const { y: top, solid } of frames) frame(c, bx, top + go * 0.4, bw, bh, t, solid ? INK : "#a58546", solid); c.restore();
      }
      // The pocket covers the foot of the card.
      c.save(); c.shadowColor = "rgba(44,50,30,.35)"; c.shadowBlur = 10 * scaleOf(c); c.shadowOffsetY = -2 * scaleOf(c); c.fillStyle = E; c.beginPath(); c.moveTo(x, hinge); c.lineTo(W / 2 - 24, hinge + h * 0.50); c.quadraticCurveTo(W / 2, hinge + h * 0.56, W / 2 + 24, hinge + h * 0.50); c.lineTo(x + w, hinge); c.lineTo(x + w, hinge + h); c.lineTo(x, hinge + h); c.closePath(); c.fill(); c.restore();
      for (const [dy, tone] of [[1.2, "rgba(255,255,255,.5)"], [0, "rgba(70,80,54,.32)"]] as const) { c.strokeStyle = tone; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, hinge + h + dy); c.lineTo(W / 2 - 24, hinge + h * 0.50 + dy); c.moveTo(x + w, hinge + h + dy); c.lineTo(W / 2 + 24, hinge + h * 0.50 + dy); c.stroke(); }
      if (turned <= 0) { c.save(); c.shadowColor = "rgba(44,50,30,.45)"; c.shadowBlur = 14 * scaleOf(c); c.shadowOffsetY = 4 * scaleOf(c); flap(-turned, E2); c.restore(); stamp(c, W / 2, hinge + tip * 0.94, seal, facts.name, since(time, 1.65, 2.2)); }
      const offered = text("again") ? since(time, 1.9, CLOSING) : 0; if (sent) frame(c, (W - 220) / 2, under, 220, line, offered, INK, true); frame(c, (W - 220) / 2, last, 220, line, offered, "#a58546"); c.restore(); return time - turnedAt < CLOSING + 0.1;
    },
  };
});
/** The seal, that falls and sets. `t` goes from 0 to 1. */
function stamp(c: Ink, x: number, y: number, r: number, name: string, t: number) {
  const wax = picture("sello"); if (t <= 0 || !wax) return;
  const fall = 1 - (1 - t) ** 3, size = r * 2.2 * lerp(1.7, 1, fall); c.save(); c.textAlign = "center"; c.textBaseline = "alphabetic"; c.globalAlpha = clamp(t * 3); c.save(); c.shadowColor = `rgba(40,36,20,${lerp(0.18, 0.5, fall)})`; c.shadowBlur = lerp(50, 14, fall) * scaleOf(c); c.shadowOffsetY = lerp(46, 7, fall) * scaleOf(c); c.translate(x, y); c.rotate(lerp(-0.5, -0.09, fall)); c.drawImage(wax, -size / 2, -size / 2, size, size); c.restore();
  c.translate(x, y); c.rotate(-0.09); const s = size / 2.2; monogram(name, s * 0.74, (word, dx, z) => { c.font = font(z); c.fillStyle = "rgba(255,240,200,.75)"; c.fillText(word, dx + 0.9, s * 0.235 + 1.1); c.fillStyle = "rgba(70,42,8,.55)"; c.fillText(word, dx - 0.7, s * 0.235 - 0.8); c.fillStyle = "#7c5719"; c.fillText(word, dx, s * 0.235); }); c.restore();
}
export const scenes: Scenes<WeddingFacts, WeddingSceneId> = { cover, message, story, date, ceremony: venue("ceremony"), reception: venue("reception"), gallery, dress, gifts, note, rsvp };
