/**
 * Azahar: one branch for each of them comes down the wall, goes around what they have
 * lived together and, when the guest says yes, the two cross and flower.
 */
import type { Scene, SceneView, Scenes } from "@/invitations/kit/scenes/stage";
import { couple, type WeddingFacts } from "@/invitations/kit/scenes/wedding";
import { SIGNATURE_ROOM } from "@/invitations/kit/signature/signature";
import { carvedHour, type SectionId } from "./copy";
import { screensOf } from "./rest";
import { crossing, dateLayout, figuresLayout, niche } from "./wall/branches";
import { isWide, lerp, part, picture, seen, TAU } from "./wall/common";
import { CREAM, dressLayout, galleryLayout, giftsLayout, messageLayout, noteLayout, receptionLayout, SOFT, storyLayout, type Frame } from "./wall/layout";
import type { Relief } from "./wall/relief";
import { answer, arrange, button, engrave, follow, rising, setText, upper, wall, widthOf, type C } from "./wall/wall";

export { ready } from "./wall/wall";

const scene = (id: SectionId, mount: (x: C) => SceneView | void, opening?: number): Scene<WeddingFacts> => ({ screens: (facts) => screensOf(id, facts), opening, mount });
/** The guest is answering again, so an answer kept from before no longer counts. */
let reopened = false, forget = () => {};

/** Where the names go: a long one takes two lines. */
function coverLayout(x: C) {
  const { W, H } = x, wide = isWide(x), { one, two, joint } = couple(x.facts.name), cx = W / 2, room = wide ? Math.min(W * 0.5, 700) : W * 0.69;
  const splitName = (n: string) => { const p = upper(n).split(" "); if (p.length < 2 || widthOf(upper(n)) * 40 < room) return [upper(n)]; let best = [upper(n)], v = 1e9; for (let i = 1; i < p.length; i++) { const l = [p.slice(0, i).join(" "), p.slice(i).join(" ")], a = Math.max(...l.map((q) => widthOf(q))); if (a < v) { v = a; best = l; } } return best; };
  const A = splitName(one), B = two ? splitName(two) : [], widest = Math.max(...[...A, ...B].map((l) => widthOf(l))), n = A.length + B.length, size = Math.min(room / widest, H * (n > 2 ? 0.085 : 0.115), wide ? 118 : 92), step = size * 1.16, y = size * 0.34, tall = n * step + (two ? size * 0.78 : 0), top = H * (wide ? 0.42 : 0.43) - tall / 2;
  return { wide, two, joint, cx, A, B, size, step, y, tall, top };
}

const cover = scene("cover", (x) => {
  const { W, H } = x, { wide, two, joint, cx, A, B, size, step, y, tall, top } = coverLayout(x), under = top + tall + size * 0.12, width = Math.max(...[...A, ...B].map((line) => widthOf(line))) * size;
  wall(x, "cover", { build(m) {
    let b = top + size * 0.86; for (const l of A) { engrave(m, { text: l, x: cx, y: b, size }); b += step; }
    if (two) { const yy = b - step + size * 0.62; engrave(m, { text: upper(joint), x: cx, y: yy + y * 0.36, size: y * 1.25 }); for (const s of [-1, 1]) m.carve({ x: cx + (s < 0 ? -size * 1.25 : size * 0.42) - 4, y: yy - 6, w: size * 0.83 + 8, h: 12 }, (o) => o.fillRect(cx + (s < 0 ? -size * 1.25 : size * 0.42), yy - 1, size * 0.83, 2.2), (d) => -Math.max(0, d) * 1.2, true); b += size * 0.78; for (const l of B) { engrave(m, { text: l, x: cx, y: b, size }); b += step; } }
  } });
  x.written({ x: cx - width / 2, y: top, w: width, h: tall });
  setText(x, "kicker", { x: W * 0.1, y: top - 44, w: W * 0.8, h: 30 }, wide ? 24 : 20, { color: SOFT });
  setText(x, "when", { x: W * 0.15, y: under, w: W * 0.7, h: 26 }, wide ? 22 : 18.5);
  setText(x, "guest", { x: W * 0.16, y: under + 26 + H * 0.022, w: W * 0.68, h: 62 }, wide ? 28 : 23, { display: true, leading: 1.25, color: SOFT, min: 16 });
  return { advance(p) { seen(x.style, x.text("kicker"), part(p, 0.1, 0.5)); seen(x.style, x.text("when"), part(p, 0.3, 0.7)); seen(x.style, x.text("guest"), part(p, 0.55, 0.95)); } };
}, 3000);

/** A short carved line between two texts. */
const groove = (m: Relief, cx: number, y: number, w: number) => m.carve({ x: cx - w / 2 - 6, y: y - 7, w: w + 12, h: 14 }, (o) => o.fillRect(cx - w / 2, y - 1.1, w, 2.2), (d) => -Math.max(0, d) * 1.2, true);

const message = scene("message", (x) => {
  const { cx, cy, rx, ry, rows, over } = messageLayout(x), portrait = x.stage.querySelector<HTMLElement>("img[data-photo]"), oval = (o: CanvasRenderingContext2D, e: number) => { o.beginPath(); o.ellipse(cx, cy, rx + e, ry + e, 0, 0, 7); }, box = { x: cx - rx - 34, y: cy - ry - 34, w: rx * 2 + 68, h: ry * 2 + 68 };
  const words = x.facts.name.split(/\s+/).filter((p) => !/^(los|las|la|el|de|del|familia|y|e|&|\+)$/i.test(p)), { one, two } = couple(x.facts.name), letters = (two ? [one, two] : words.slice(0, 2)).map((p) => upper(p.replace(/^(los|las|la|el)\s+/i, "")[0] ?? "")), size = Math.min(ry * 0.98, ...letters.map((l) => (rx * 0.64) / widthOf(l, 0)));
  wall(x, "message", { build(m) {
    // The sunken ground, a ring and a row of beads.
    m.carve(box, (o) => { oval(o, 0); o.fill(); }, (d) => (d > 0 ? -Math.min(portrait ? 9 : 5, d * 0.9) : 0));
    m.carve(box, (o) => { oval(o, 5); o.lineWidth = 9; o.stroke(); }, (d) => (d > 0 ? 6 * Math.sqrt(Math.min(1, d / 4.5)) : 0));
    const perimeter = Math.PI * (3 * (rx + ry + 32) - Math.sqrt((3 * (rx + 16) + ry + 16) * (rx + 16 + 3 * (ry + 16)))), n = Math.round(perimeter / 10.5);
    m.carve(box, (o) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; o.beginPath(); o.arc(cx + Math.cos(a) * (rx + 16), cy + Math.sin(a) * (ry + 16), 3.7, 0, 7); o.fill(); } }, (d) => (d > 0 ? 3.6 * Math.sqrt(Math.min(1, d / 3.4)) : 0));
    if (!portrait) { const p = letters.length > 1 ? rx * 0.4 : 0; letters.forEach((l, i) => engrave(m, { text: l, x: cx + (i ? p : -p), y: cy + size * 0.35, size, air: 0 }, 1.2)); if (letters.length > 1) m.carve({ x: cx - 8, y: cy - ry * 0.5, w: 16, h: ry }, (o) => o.fillRect(cx - 1, cy - ry * 0.42, 2, ry * 0.84), (d) => -Math.max(0, d) * 1.2, true); }
    if (rows.message && rows.hosts) groove(m, cx, (rows.message.y + rows.message.h + rows.hosts.y) / 2, 54);
  } });
  if (portrait) x.style(portrait, { position: "absolute", left: `${cx - rx}px`, top: `${cy - ry}px`, width: `${rx * 2}px`, height: `${ry * 2}px`, objectFit: "cover", border: "0", borderRadius: "50%", zIndex: "1" });
  let rise = () => {};
  arrange(x, "message", rows, [[portrait, cy]], () => rise());
  if (over) rise = rising(x, ["message", "hosts"], { top: cy + ry + 44, bottom: x.H - 60, over });
});

const story = scene("story", (x) => {
  const { rows, w } = storyLayout(x), f = rows.story, hold = x.text("story")?.querySelector<HTMLElement>("[data-initial]") ?? null, initial = upper(hold?.textContent ?? ""), tall = f.size * (f.leading ?? 1.4), size = (tall * 2 + f.size * 0.64) / 0.7, aw = initial ? widthOf(initial, 0) * size : 0;
  wall(x, "story", { build(m) { if (initial) engrave(m, { text: initial, x: (x.W - w) / 2 + aw / 2, y: f.y + tall * 2.5 + f.size * 0.3, size, air: 0 }, 1.25); } });
  arrange(x, "story", rows);
  // The initial is carved: the text leaves room for it, and the letter is still there for reading aloud.
  if (initial) x.style(hold, { float: "left", width: `${aw + f.size * 0.34}px`, height: `${tall * 2.9}px`, color: "transparent", overflow: "hidden" });
});

const figures = scene("figures", (x) => {
  const { W, H } = x, chosen = x.facts.figures, wide = isWide(x), places = figuresLayout(x, chosen.length), grown = (here: number, i: number) => part(here, places[i].foot / x.full - 0.24, places[i].foot / x.full + 0.02);
  wall(x, "figures", {
    build() {}, needs: chosen.map(({ id }) => `figure-${id}`),
    figures: (here) => places.flatMap(({ x: fx, foot, t }, i) => {
      const image = picture(`figure-${chosen[i].id}`); if (!image) return [];
      const tall = image.naturalHeight / 3, w = t * Math.min(1, image.naturalWidth / tall) * (tall < image.naturalWidth ? 1.06 : 1);
      return [{ image, x: fx, y: foot, w, growth: grown(here, i) }];
    }),
  });
  setText(x, "title", { x: W * 0.1, y: H * (wide ? 0.055 : 0.04), w: W * 0.8, h: 40 }, wide ? 30 : 25, { display: true, color: SOFT });
  places.forEach(({ side, text, foot, t }, i) => {
    const tall = setText(x, `figure${i}`, { x: text.x, y: 0, w: text.w, h: text.h * 0.86 }, wide ? 25 : W > 600 ? 29 : 20.5, { display: true, leading: 1.28, align: side < 0 ? "left" : "right" });
    x.style(x.text(`figure${i}`), { top: `${foot - t * 0.5 - tall / 2}px` });
  });
  follow(x, "figures", (here) => { seen(x.style, x.text("title"), part(here, -0.1, 0.1)); places.forEach((_, i) => seen(x.style, x.text(`figure${i}`), part(grown(here, i), 0.35, 1))); });
});

const gallery = scene("gallery", (x) => {
  const { W } = x, { frames, display } = galleryLayout(x), wide = isWide(x), ready = x.stage.querySelector<HTMLElement>("[data-gallery]"), buttons = [...x.stage.querySelectorAll<HTMLElement>("[data-gallery] button")];
  const shape = (o: CanvasRenderingContext2D, { x: a, y, w, h, arch }: Frame, e: number) => { o.beginPath(); if (arch) { o.moveTo(a - e, y + h + e); o.lineTo(a - e, y + w / 2); o.arc(a + w / 2, y + w / 2, w / 2 + e, Math.PI, 0); o.lineTo(a + w + e, y + h + e); } else o.rect(a - e, y - e, w + e * 2, h + e * 2); o.closePath(); };
  wall(x, "gallery", { build(m) { for (const q of frames) { const box = { x: q.x - 24, y: q.y - 24, w: q.w + 48, h: q.h + 48 }; m.carve(box, (o) => { shape(o, q, 0); o.fill(); }, (d) => (d > 0 ? -Math.min(8, d * 1.1) : d > -13 ? 6 * Math.sqrt(Math.max(0, 1 - ((d + 6.5) / 6.5) ** 2)) : d > -17 ? 1.6 : 0)); } } });
  setText(x, "title", { x: W * 0.1, y: display, w: W * 0.8, h: 60 }, wide ? 46 : 37, { display: true });
  if (ready) x.style(ready, { position: "static", display: "block", margin: "0", padding: "0", listStyle: "none" });
  buttons.forEach((b, i) => { const q = frames[i]; if (!q) { x.style(b, { display: "none" }); return; } x.style(b, { position: "absolute", left: `${q.x}px`, top: `${q.y}px`, width: `${q.w}px`, height: `${q.h}px`, padding: "0", border: "0", background: "none", overflow: "hidden", borderRadius: q.arch ? `${q.w / 2}px ${q.w / 2}px 0 0` : "0", boxShadow: "none", zIndex: "1", cursor: "pointer", pointerEvents: "auto" }); });
  // Each photo clears and settles in its frame when the branches go by it.
  follow(x, "gallery", (b) => { seen(x.style, x.text("title"), part(b, -0.05, 0.15)); buttons.forEach((e, i) => { const q = frames[i]; if (!q) return; const y = (q.y + q.h * 0.5) / x.full + (i % 2 ? 0.05 : 0), k = part(b, y - 0.3, y + 0.04); seen(x.style, e, k); const f = e.querySelector("img"); x.style(f, { transform: `scale(${lerp(1.16, 1, k).toFixed(4)})` }); }); });
});

const date = scene("date", (x) => {
  const { W } = x, { wide, r, cy, month, countdown } = dateLayout(x), cx = W / 2, day = String(x.facts.day), size = Math.min(r * 1.12, (r * 1.2) / widthOf(day, 0)), box = Math.min(W * 0.69, 460);
  wall(x, "date", { build: (m) => engrave(m, { text: day, x: cx, y: cy + size * 0.44, size, air: 0 }, 1.25) });
  x.written({ x: cx - r * 0.6, y: cy - size * 0.3, w: r * 1.2, h: size * 0.75 });
  setText(x, "weekday", { x: cx - r * 0.7, y: cy - size * 0.3 - (wide ? 52 : 46), w: r * 1.4, h: 36 }, wide ? 30 : 25, { display: true, color: SOFT });
  setText(x, "month", { x: W * 0.14, y: month, w: W * 0.72, h: 40 }, wide ? 34 : 27, { display: true, color: SOFT, min: 14 });
  x.style(x.text("left"), { position: "absolute", left: `${(W - box) / 2}px`, top: `${countdown}px`, width: `${box}px`, fontSize: wide ? "16px" : "15px" });
});

const ceremony = scene("ceremony", (x) => {
  const { H } = x, { long, wide, w, r, cx, top, foot, cy } = niche(x), moment = x.facts.ceremony!, { digits } = carvedHour(x.facts, moment), size = Math.min(w * (long ? 0.24 : 0.31), (w * 0.62) / widthOf(digits, 0.02)), link = x.text("link");
  const arch = (o: CanvasRenderingContext2D, e: number) => { o.beginPath(); o.moveTo(cx - r - e, foot + e); o.lineTo(cx - r - e, cy); o.arc(cx, cy, r + e, Math.PI, 0); o.lineTo(cx + r + e, foot + e); o.closePath(); };
  wall(x, "ceremony", { build(m) {
    // A niche: a moulding outwards and the ground sunken.
    m.carve({ x: cx - r - 40, y: top - 40, w: w + 80, h: foot - top + 80 }, (o) => { arch(o, 0); o.fill(); }, (d) => (d > 0 ? -Math.min(15, 15 * part(d, 0, 9)) : d > -20 ? 6.5 * Math.sqrt(Math.max(0, 1 - ((d + 10) / 9) ** 2)) : 0));
    engrave(m, { text: digits, x: cx, y: cy + size * 0.95, size, air: 0.02 }, 1.1);
  } });
  x.written({ x: cx - w * 0.31, y: cy + size * 0.2, w: w * 0.62, h: size * 0.8 });
  setText(x, "title", { x: cx - r * 0.8, y: cy - size * 0.4, w: w * 0.8, h: 40 }, wide ? 28 : 25, { display: true, color: SOFT });
  // What is under the hour shares the room that is left down to the foot of the niche.
  const bh = Math.max(45, Math.min(48, H * 0.075)); let y = cy + size * 1.1 + 10;
  y += setText(x, "half", { x: cx - r * 0.86, y, w: w * 0.86, h: 26 }, 18, { color: SOFT, min: 14 }) + 12;
  const room = foot - y - (link ? bh + 30 : 20);
  y += setText(x, "place", { x: cx - r * 0.86, y, w: w * 0.86, h: room * 0.5 }, 26, { display: true, leading: 1.15, min: 15 }) + 6;
  y += setText(x, "address", { x: cx - r * 0.86, y, w: w * 0.86, h: room * 0.48 }, 17.5, { leading: long ? 1.22 : 1.28, min: 14 }) + 16;
  button(x, link, { x: cx - 78, y: Math.min(y, foot - bh - 12), w: 156, h: bh });
});

const reception = scene("reception", (x) => {
  const { W } = x, d = receptionLayout(x), { rows, cable, bulbs, bulb, tips } = d, cx = W / 2, { digits } = carvedHour(x.facts, x.facts.reception), size = Math.min(rows["#hour"].h * 0.96, (W * 0.6) / widthOf(digits, 0.02)), tall = bulb * 2.6, lit = (b: number, i: number) => part(b, 0.36 + i * 0.045, 0.46 + i * 0.045);
  wall(x, "reception", { build(m) {
    m.carve({ x: -10, y: Math.max(-60, rows["#lights"].y - 20), w: W + 20, h: rows["#lights"].h + 40 }, (o) => { o.lineWidth = 3.4; o.lineJoin = "round"; o.beginPath(); cable.forEach((p, i) => (i ? o.lineTo(p.x, p.y) : o.moveTo(p.x, p.y))); o.stroke(); }, (e) => (e > 0 ? 3 * Math.sqrt(Math.min(1, e / 1.7)) : 0));
    for (const c of tips.slice(1, -1)) m.carve({ x: c.x - 14, y: c.y - 14, w: 28, h: 28 }, (o) => { o.beginPath(); o.arc(c.x, c.y, 6.5, 0, 7); o.fill(); }, (e) => (e > 0 ? 6 * Math.sqrt(Math.min(1, e / 6)) : 0));
    engrave(m, { text: digits, x: cx, y: rows["#hour"].y + size * 0.82, size, air: 0.02 }, 1.2);
  }, needs: ["piece-bulb"], figures: (b) => { const image = picture("piece-bulb"); return image ? bulbs.map((f) => ({ image, x: f.x, y: f.y + tall, w: (tall * 76) / 130, growth: part(b, 0, 0.12) })) : []; }, bulbs: (b) => bulbs.map((f, i) => [f.x, f.y + tall * 0.63, lit(b, bulbs.length < 9 ? i : i * 0.6), bulb * 0.9]) });
  x.written({ x: cx - W * 0.3, y: rows["#hour"].y, w: W * 0.6, h: size * 0.85 });
  const link = x.text("link"), at = rows["#link"]; if (at) button(x, link, { x: cx - 82, y: at.y, w: 164, h: 50 });
  arrange(x, "reception", rows, at ? [[link, at.y]] : []);
});

const dress = scene("dress", (x) => {
  const { W, facts } = x, { rows, fig, w, perRow, swatchRows } = dressLayout(x), known = facts.colors?.known ?? [], zone = rows["#colors"], points: Array<{ x: number; y: number; r: number; step: number }> = [];
  if (zone) { const tall = zone.h / swatchRows, r = Math.min(24, tall * 0.27); known.forEach((_, i) => { const f = Math.floor(i / perRow), n = Math.min(perRow, known.length - f * perRow), step = Math.min(w / perRow, 108); points.push({ x: W / 2 + ((i % perRow) - (n - 1) / 2) * step, y: zone.y + tall * f + r + 8, r, step }); }); }
  wall(x, "dress", { build(m) { for (const { x: a, y, r } of points) m.carve({ x: a - r - 12, y: y - r - 12, w: r * 2 + 24, h: r * 2 + 24 }, (o) => { o.beginPath(); o.arc(a, y, r, 0, 7); o.fill(); }, (d) => (d > 0 ? -Math.min(4, d) : d > -7 ? 3.6 * Math.sqrt(Math.max(0, 1 - ((d + 3.5) / 3.5) ** 2)) : 0)); }, needs: ["piece-clothes"], figures: (b) => { const image = picture("piece-clothes"); return image ? [{ image, x: fig.x, y: fig.y, w: fig.w, growth: part(b, 0.12, 0.42) }] : []; } });
  const more: Array<[Element | null, number]> = [];
  // The colors are enamel set in the wall: they look as they are, without the light of the afternoon.
  points.forEach(({ x: a, y, r, step }, i) => { const e = document.createElement("i"), { hex } = known[i]; e.style.cssText = `position:absolute;left:${a - r}px;top:${y - r}px;width:${r * 2}px;height:${r * 2}px;border-radius:50%;background:radial-gradient(circle at 34% 30%,rgba(255,255,255,.42),transparent 46%),${hex};box-shadow:inset 0 2px 5px rgba(40,25,10,.45),inset 0 0 0 1px rgba(60,40,20,.28);z-index:1`; x.add(e, true); more.push([e, y]); const n = x.text(`color${i}`), tall = setText(x, `color${i}`, { x: a - step / 2 + 2, y: y + r + 9, w: step - 4, h: 22 }, 16, { min: 14 }); more.push([n, y + tall]); });
  arrange(x, "dress", rows, more);
});

const gifts = scene("gifts", (x) => {
  const { rows, fig, n } = giftsLayout(x), name = `piece-${n}`, link = x.text("link"), at = rows["#link"];
  wall(x, "gifts", { build() {}, needs: [name], figures: (here) => { const image = picture(name); return image ? [{ image, x: fig.x, y: fig.y, w: fig.w, growth: part(here, 0.12, 0.45) }] : []; } });
  if (at) button(x, link, { x: x.W / 2 - 82, y: at.y, w: 164, h: 50 });
  arrange(x, "gifts", rows, at ? [[link, at.y]] : []);
});

const note = scene("note", (x) => {
  const { rows, fig, n, plaque: q } = noteLayout(x), corner = 20;
  // A plaque with its corners turned inwards.
  const outline = (o: CanvasRenderingContext2D, e: number) => { const [a, b, c, d] = [q.x - e, q.y - e, q.x + q.w + e, q.y + q.h + e], r = corner - e * 0.4; o.beginPath(); o.moveTo(a + r, b); o.lineTo(c - r, b); o.arc(c, b, r, Math.PI, Math.PI / 2, true); o.lineTo(c, d - r); o.arc(c, d, r, -Math.PI / 2, Math.PI, true); o.lineTo(a + r, d); o.arc(a, d, r, 0, -Math.PI / 2, true); o.lineTo(a, b + r); o.arc(a, b, r, Math.PI / 2, 0, true); o.closePath(); };
  wall(x, "note", { build(m) { const box = { x: q.x - 20, y: q.y - 20, w: q.w + 40, h: q.h + 40 }; m.carve(box, (o) => { outline(o, 0); o.fill(); }, (d) => (d > 0 ? 7 * Math.sqrt(Math.min(1, d / 6)) - (d > 11 ? Math.min(4, (d - 11) * 0.9) : 0) : 0)); const t = rows.title; if (t && (rows.children || rows.note)) groove(m, x.W / 2, t.y + t.h + 9 , 46); }, needs: n ? [`piece-${n}`] : [], figures: (b) => { const image = fig && picture(`piece-${n}`); return image && fig ? [{ image, x: fig.x, y: fig.y, w: fig.w, growth: part(b, 0.1, 0.4) }] : []; } });
  arrange(x, "note", rows);
});

/** Night. The guest answers, the name is carved and the two branches cross under it. */
const rsvp = scene("rsvp", (x) => {
  const { W, H, facts } = x, wide = isWide(x), cx = W / 2, width = Math.min(W * 0.72, 380), Q = crossing(x), nameAt = Math.min(H * 0.32, Q.y - H * 0.26), color = CREAM, novi = x.text("novi"), field = x.text("field");
  let said: "" | "yes" | "no" = "", guest = "", p = 0;
  const carveAgain = wall(x, "rsvp", { tint: [1.75, 1.18, 0.52], build(m) {
    if (!guest) return;
    // A long name takes two or three lines: the split that leaves the biggest letter.
    const room = Math.min(W * 0.74, 620), tall = wide ? 124 : 106, all = upper(guest).split(/\s+/).slice(0, 8); let best = { size: 0, lines: [""], score: 0 };
    for (let cut = 0; cut < 1 << (all.length - 1); cut++) {
      const lines = [all[0]]; all.slice(1).forEach((word, i) => { if (cut & (1 << i)) lines.push(word); else lines[lines.length - 1] += ` ${word}`; }); if (lines.length > 3) continue;
      const size = Math.min(wide ? 84 : 62, tall / (1 + (lines.length - 1) * 1.16), ...lines.map((line) => room / widthOf(line))), score = size / (1 + (lines.length - 1) * 0.3); if (score > best.score + 0.1) best = { size, lines, score };
    }
    const { size, lines } = best; lines.forEach((line, i) => engrave(m, { text: line, x: cx, y: nameAt - (lines.length > 1 ? 10 : 0) + size * 0.36 + (i - (lines.length - 1) / 2) * size * 1.16, size }, 1.15));
  } });
  x.style(x.signature, { color: CREAM });
  let y = H * (facts.rsvp ? 0.115 : 0.3);
  y += setText(x, "title", { x: W * 0.06, y, w: W * 0.88, h: 60 }, wide ? 46 : facts.rsvp ? 33 : 42, { display: true, color, leading: 1.15 }) + 8;
  setText(x, "see", { x: W * 0.08, y, w: W * 0.84, h: 40 }, wide ? 28 : 24, { display: true, color });
  if (x.text("deadline")) y += setText(x, "deadline", { x: W * 0.1, y, w: W * 0.8, h: 28 }, 18, { color }); y += H * 0.028;
  if (field) {
    const tall = Math.max(45, Math.min(50, H * 0.068)), box = (gap: number) => { const at = { x: cx - width / 2, y, w: width, h: tall }; y += tall + gap; return at; };
    y += setText(x, "status", { x: W * 0.1, y, w: W * 0.8, h: 26 }, 17, { color }) + 6;
    const at = box(10); x.style(field, { position: "absolute", left: `${at.x}px`, top: `${at.y}px`, width: `${at.w}px`, height: `${at.h}px`, zIndex: "3", pointerEvents: "auto" });
    button(x, x.text("yes"), box(10), { solid: true, color }); button(x, x.text("no"), box(0), { color });
  }
  x.style(novi, { position: "absolute", left: `${cx - Math.min(W * 0.78, 460) / 2}px`, top: `${y}px`, width: `${Math.min(W * 0.78, 460)}px`, maxHeight: `${Q.y - H * 0.055 - y}px`, overflowY: "auto", zIndex: "3", pointerEvents: "auto", color: CREAM });
  // The ending: who is coming, over the flowers, and under them what is left to do.
  setText(x, "thanks", { x: W * 0.08, y: nameAt - (wide ? 128 : 112), w: W * 0.84, h: 50 }, wide ? 34 : 28, { display: true, color }); setText(x, "until", { x: W * 0.08, y: nameAt + (wide ? 66 : 54), w: W * 0.84, h: 34 }, wide ? 24 : 21, { display: true, color });
  setText(x, "sorry", { x: W * 0.1, y: nameAt - 50, w: W * 0.8, h: 100 }, wide ? 40 : 32, { display: true, color, leading: 1.2 });
  const send = x.text("send"), again = x.text("again"), low = Math.min(H * 0.905, H - SIGNATURE_ROOM - 50), half = Math.min((W * 0.92 - 10) / 2, 220);
  button(x, send, { x: cx - half - 5, y: low, w: half, h: 46 }, { solid: true, color, size: W < 380 ? 15 : 16.5 }); button(x, again, { x: send ? cx + 5 : cx - half / 2, y: low, w: half, h: 46 }, { color, size: W < 380 ? 15 : 16.5 });
  const form = ["title", "see", "deadline", "status", "field", "yes", "no", "novi"], ending = ["thanks", "until", "sorry", "send", "again"];
  const show = () => { const light = part(p, 0.22, 0.38); for (const key of form) seen(x.style, x.text(key), said ? 0 : light); for (const key of ending) seen(x.style, x.text(key), said && (key === "sorry" ? said === "no" : said === "yes" || key === "send" || key === "again") ? light : 0); };
  const open = () => { said = ""; guest = ""; reopened = true; answer(""); show(); carveAgain(); };
  // The button is of the page, so it outlives the scene: each scene takes the place of the one before.
  forget(); again?.addEventListener("click", open); forget = () => again?.removeEventListener("click", open); show();
  return {
    // Without a confirmation to give, the branches meet when the guest gets to the end.
    advance(q) { p = q; show(); if (!facts.rsvp && q > 0.7) answer("yes"); },
    reply({ name, coming, settled = false }) {
      if (settled && reopened) return;
      reopened = false; said = coming ? "yes" : "no"; guest = coming ? name.trim() : ""; answer(said, settled); show(); carveAgain();
    },
  };
});

export const scenes: Scenes<WeddingFacts, SectionId> = { cover, message, story, figures, gallery, date, ceremony, reception, dress, gifts, note, rsvp };
