import { SIGNATURE_ROOM } from "@/invitations/kit/signature/signature";
import { sceneOrder, type Facts, type SceneId } from "@/invitations/kit/scenes/facts";
import type { Reply, Scene, SceneContext, Scenes } from "@/invitations/kit/scenes/stage";
import { order, reply as said } from "./copy";
import { gate, hall, hallCamera, inFront, openBox, shore, steps, stopAt, wake, stopsOf, tower, towerPlace, wallsOf, type Hall } from "./mundo/castillo";
import { ARRIVAL, arrival, bloom, brush, gather, her, inside, isWide, open, scene, skyward, type Ink, type View } from "./mundo/noche";
import { BODY, clamp, lerp, part, put, TITLE, wrap, type Look } from "./mundo/medidas";

const CREAM = "#fff4de", GOLD = "#ffd489", MIST = "#d3cbf2", FOCUS = 0.3;
type Stretch = { draw(c: Ink, u: number, time: number): void; texts(u: number, time: number): void; reply?(reply: Reply): void };
/** One clock for all the sections, so that nothing jumps when one takes the place of another. */
let born = 0;
/** A phone that cannot follow (under 14 pictures a second for 30 in a row) draws with fewer points, and less often while nobody scrolls. */
let slow = false;
const pace: number[] = [];
const measure = (gap: number) => { if (slow || gap > 1000) return; pace.push(gap); if (pace.length === 30) { slow = pace.sort((a, b) => a - b)[15] > 70; pace.length = 0; } };

/**
 * A stretch of the single shot. Each section lies one screen under the one
 * before and stays hidden until it reaches the top, with the same picture the
 * other one had, so the change of section is never seen. Without motion it
 * draws the moment `rest`.
 */
function stretch(screens: number | ((facts: Facts) => number), rest: number | ((facts: Facts) => number), build: (context: SceneContext, view: View) => Stretch): Scene {
  return {
    screens,
    mount(context) {
      const { stage, W, H, full, still, canvas, facts } = context, section = stage.parentElement!, first = !section.previousElementSibling, c = canvas(), long = typeof screens === "function" ? screens(facts) : screens, calm = typeof rest === "function" ? rest(facts) : rest;
      born ||= performance.now();
      const { draw, texts, reply } = build(context, { W, H, full });
      let u = 0, last = 0, dirty = true, frame = 0, light = false;
      section.dataset.rest = String(calm);
      const pinned = () => still || first || section.getBoundingClientRect().top <= 1;
      const lighten = () => { light = true; const { canvas: node } = c, points = Math.min(1.25, devicePixelRatio || 1); node.width = Math.round(W * points); node.height = Math.round(full * points); c.setTransform(points, 0, 0, points, 0, 0); };
      const paint = (now: number) => { if (slow && !light) lighten(); const time = still ? 60 : (now - born) / 1000; stage.style.clipPath = pinned() ? "" : "inset(100%)"; draw(c, u, time); texts(u, time); dirty = false; last = now; };
      const forget = open(() => { dirty = true; if (still && c.canvas.isConnected) paint(0); }, { W, H, full });
      const loop = (now: number) => {
        if (!c.canvas.isConnected) { forget(); return; }
        const { top, bottom } = section.getBoundingClientRect();
        if (last && last === frame) measure(now - frame);
        frame = now;
        if ((top <= 1 || first) && bottom > 0 && !document.hidden && (dirty || now - last > (slow ? 90 : 30))) paint(now); else if (!first && top > 1) stage.style.clipPath = "inset(100%)";
        requestAnimationFrame(loop);
      };
      if (!still) requestAnimationFrame(loop);
      return {
        advance(p) { u = Math.max(0, still ? calm : (p * (H * 0.72 + (long - 1) * full) - H * 0.72) / full); dirty = true; if (still || !last) paint(performance.now()); },
        ...(reply && { reply(answer: Reply) { reply(answer); dirty = true; if (still) paint(performance.now()); } }),
      };
    },
  };
}
const seen = (style: SceneContext["style"], element: HTMLElement | null, light: number, rise = 0) => style(element, { opacity: light.toFixed(3), transform: `translateY(${rise.toFixed(1)}px)`, visibility: light < 0.01 ? "hidden" : "visible" });

/** The three lines of the tale: when each one comes and goes. */
const TALE = [["first", 0.42, 1.02], ["second", 1.28, 1.86], ["third", 2.28, 3.12]] as const;
const cover = stretch(ARRIVAL + 1, 4.1, ({ stage, text, style, photo, still }, view) => {
  const { W, H } = view, name = stage.querySelector("h1"), kicker = text("kicker"), date = text("date"), guest = text("guest"), wide = isWide(view), margin = W * 0.07, tale = TALE.map(([key]) => text(key));
  const small = { size: clamp(W * 0.028, 18, 22), min: 15, family: BODY, leading: 1.35, color: CREAM, align: "center" as const };
  const w = Math.min(W - 2 * margin, 820), x = (W - w) / 2, top = H * (wide ? 0.05 : 0.055);
  tale.forEach((line) => put(style, line, { x, y: top, w, h: H * 0.2 }, { size: clamp(W * 0.056, 31, 46), min: 20, family: TITLE, leading: 1.22, color: CREAM, align: "center" }));
  let place = "", box = { x: 0, y: 0, w: 0, h: 0 };
  const above = () => {
    // The greeting of a personal link, in the letter of the name: a long one takes two lines.
    const near = wide ? w : w * 0.88, lines = (size: number) => wrap(guest!.textContent!, `400 ${size}px ${TITLE}`, near).lines, whole = clamp(W * 0.062, 23, 38), greet = guest && lines(whole) > 1 ? Math.max(20, whole * 0.84) : whole, hello = guest ? lines(greet) * greet * 1.2 + 8 : 0, below = (date ? small.size * 1.35 : 0) + hello;
    let y = top + put(style, kicker, { x, y: top, w, h: 40 }, { ...small, color: GOLD }) + 2;
    const nw = wide ? W * 0.84 : w, nx = (W - nw) / 2, h = put(style, name, { x: nx, y, w: nw, h: H * (wide ? 0.24 : 0.285) - below }, { size: Math.min(W * 0.27, 150), min: 28, family: TITLE, leading: 1.06, color: CREAM, align: "center" }), size = parseFloat(name!.style.font.match(/([\d.]+)px/)![1]);
    const { widest } = wrap(name!.textContent!, `400 ${size}px ${TITLE}`, nw);
    box = { x: (W - widest) / 2, y, w: widest, h }; y += h + 6;
    y += put(style, date, { x, y, w, h: 30 }, small);
    put(style, guest, { x: (W - near) / 2, y: y + 6, w: near, h: hello }, { size: greet, min: 18, family: TITLE, leading: 1.2, color: GOLD, align: "center" });
  };
  const beside = () => {
    const wideBox = wide ? W * 0.4 : W - 2 * margin, max = wide ? Math.min(W * 0.1, 150) : Math.min(W * 0.27, 130), room = H * (wide ? 0.5 : 0.3), align = wide ? "left" as const : "center" as const;
    const { lines } = wrap(name!.textContent!, `400 ${max}px ${TITLE}`, wideBox), tall = Math.min(room, lines * max * 1.06), y = wide ? H * 0.5 - tall / 2 : H * 0.94 - tall;
    put(style, kicker, { x: margin, y: y - 32, w: wideBox, h: 40 }, { ...small, color: GOLD, align });
    put(style, name, { x: margin, y, w: wideBox, h: room }, { size: max, min: 28, family: TITLE, leading: 1.06, color: CREAM, align });
  };
  return {
    draw(c, u, time) {
      arrival(c, view, u, time, photo, FOCUS);
      if (!still && time < 3.4 && u < 0.3) brush(c, box, (time - 0.5) / 2.3, time);
    },
    texts(u, time) {
      const next = u < 1.6 ? "above" : "beside";
      if (next !== place) { place = next; (next === "above" ? above : beside)(); }
      const start = next === "above", light = start ? 1 - part(u, 0.12, 0.36) : part(u, 3.6, 3.85) * (1 - part(u, 4.26, 4.46)), rise = start ? -30 * part(u, 0.08, 0.36) : 24 * (1 - part(u, 3.6, 3.85)) - 18 * part(u, 4.26, 4.46), written = start ? clamp((time - 0.5) / 2.3) : 1, veil = written < 1 ? `linear-gradient(90deg, #000 ${(written * 108 - 8).toFixed(1)}%, transparent ${(written * 108).toFixed(1)}%)` : "";
      seen(style, name, light, rise); style(name, { maskImage: veil, webkitMaskImage: veil });
      seen(style, kicker, light * (start ? part(time, 0.2, 1) : 1), rise);
      const early = start ? light * part(time, 2.2, 3.2) : 0;
      seen(style, date, early, rise); seen(style, guest, early, rise);
      TALE.forEach(([, a, b], i) => { const come = part(u, a, a + 0.14), go = part(u, b - 0.12, b); seen(style, tale[i], come * (1 - go), 18 * (1 - come) - 18 * go); });
    },
  };
});

const message = stretch(2.4, 0.9, ({ text, style, photo }, view) => {
  const { W, H } = view, wide = isWide(view), margin = W * 0.07, w = wide ? W * 0.38 : W - 2 * margin, words = text("text"), hosts = text("hosts"), align = wide ? "left" as const : "center" as const;
  const room = H * (wide ? 0.66 : 0.4), below = hosts ? 56 : 0, height = put(style, words, { x: margin, y: 0, w, h: room - below }, { size: clamp(W * 0.045, 28, 40), min: 16, family: BODY, leading: 1.26, color: CREAM, align }), y = wide ? H * 0.5 - (height + below) / 2 : H * 0.95 - height - below;
  style(words, { top: `${y}px` });
  put(style, hosts, { x: margin, y: y + height + 10, w, h: 50 }, { size: wide ? 21 : 18, family: BODY, leading: 1.35, color: GOLD, align });
  return {
    draw: (c, u, time) => her(c, view, photo, FOCUS, 1, 1, time, () => scene(c, view, 3.45, time)),
    texts(u) { const go = 1 - part(u, 1.18, 1.38), come = part(u, 0.12, 0.42), after = part(u, 0.3, 0.58); seen(style, words, come * go, 24 * (1 - come) - 14 * (1 - go)); seen(style, hosts, after * go, 16 * (1 - after) - 14 * (1 - go)); },
  };
});

const date = stretch(3.7, 1.8, ({ facts, text, style, photo, add }, view) => {
  const { W, H } = view, wide = isWide(view), title = text("title"), moments = text("moments");
  style(title, { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)" });
  const [weekday, day, month] = [facts.weekday, String(facts.day), `${facts.month} ${facts.year}`].map((words) => { const node = add(document.createElement("div"), true); node.textContent = words; return node; });
  const big = Math.min(W * 0.74, H * 0.42), size = clamp(W * 0.032, 21, 26), rows = moments?.textContent?.split("\n").length ?? 0, x = W * 0.07, w = W - 2 * x, line = { size: wide ? 42 : 34, family: TITLE, leading: 1.2, color: CREAM, align: "center" as const };
  const top = Math.max(H * 0.05, (H - 44 - big * 0.92 - 56 - rows * size * 1.5) / 2.6), wideDay = wrap(facts.day + "", `400 ${big}px ${TITLE}`, W * 2, 0).widest;
  put(style, weekday, { x, y: top, w, h: 50 }, line);
  put(style, day, { x, y: top + 34, w, h: big * 1.1 }, { size: big, family: TITLE, leading: 1, color: GOLD, align: "center", track: 0 });
  put(style, month, { x, y: top + 38 + big * 0.95, w, h: 50 }, line);
  put(style, moments, { x, y: top + 38 + big * 0.95 + 56, w, h: rows * size * 1.6 }, { size, min: 16, family: BODY, leading: 1.5, color: CREAM, align: "center" });
  let points: ReturnType<typeof inside> | null = null;
  return {
    draw(c, u, time) {
      const night = () => scene(c, view, 3.45, time, skyward(view, part(u, 0, 1)));
      her(c, view, photo, FOCUS, 1 - part(u, 0.04, 0.6), 1, time, night);
      const t = clamp((u - 0.4) / 0.95);
      const away = part(u, 2.3, 2.65);
      if (t > 0 && away < 1 && document.fonts?.status !== "loading") { points ??= inside(String(facts.day), `400 ${big}px ${TITLE}`, (W - wideDay) / 2, top + 34 + big * 0.85, wide ? 620 : 460); c.save(); gather(c, view, points, away > 0 ? 1 - away * 0.9 : t, time, big * 0.028 * (1 - away)); c.restore(); }
    },
    texts(u) {
      const go = part(u, 2.2, 2.45), show = (node: HTMLElement | null, from: number) => { const t = part(u, from, from + 0.25); seen(style, node, t * (1 - go), 16 * (1 - t) - 14 * go); };
      show(weekday, 0.95); show(month, 1.1); show(moments, 1.22); style(day, { opacity: (0.92 * part(u, 1.12, 1.42) * (1 - go)).toFixed(3), visibility: u < 1.1 || go >= 1 ? "hidden" : "visible" });
    },
  };
});

/* ---------- from here on: the clock, the ride, the castle and the slipper ---------- */
type Frame = (c: Ink, time: number) => void;
const VISITS: readonly SceneId[] = ["gallery", "dress", "colors", "gifts", "note"];
const inHall = (id: SceneId) => VISITS.includes(id);
/** The last picture of a section: the next one starts from it. */
function endOf(id: SceneId, facts: Facts, view: View, photo: HTMLImageElement | null): Frame {
  const stops = stopsOf(facts), walls = wallsOf(facts);
  if (id === "countdown") return (c, time) => tower(c, view, 1, time, 12, 0);
  if (id === "transport" || id === "ceremony") return (c, time) => shore(c, view, stops, stopAt(stops.indexOf(id)), 0, time);
  if (id === "reception") return (c, time) => gate(c, view, 1, 1, time);
  if (inHall(id)) return (c, time) => hall(c, view, facts, walls, inFront(walls, id, true), id, 1, time);
  return (c, time) => { const night = () => scene(c, view, 3.45, time, skyward(view, 1)); if (id === "date") night(); else her(c, view, photo, FOCUS, 1, 1, time, () => scene(c, view, 3.45, time)); };
}
const before = (id: SceneId, facts: Facts) => { const ids = sceneOrder(facts, order).filter((one) => one in scenes); return ids[ids.indexOf(id) - 1]; };
/** `tone`: gold names the section, cream is what one must know, and mist is what completes it. `button`: the map, in its place among the texts. */
type Row = { key: string; size: number; min?: number; title?: boolean; tone?: "gold" | "mist"; gap?: number; leading?: number; button?: boolean };
/** Texts one under the other in a box. All go down together until they fit. Returns where they end. */
function column({ text, style, H }: SceneContext, box: { x: number; y: number; w: number; h: number }, rows: Row[], { align = "center" as Look["align"], from = "top" as "top" | "middle" | "bottom" } = {}) {
  const all = rows.map((row) => ({ ...row, node: text(row.key) })).filter(({ node }) => node?.textContent), measure = (k: number) => all.map(({ node, size, min = 16, title, button, leading = title ? 1.18 : 1.4 }) => { if (button) return { letter: size, h: 48, leading, wide: false }; const letter = Math.max(min, size * k), { lines, widest } = wrap(node!.textContent!, `400 ${letter}px ${title ? TITLE : BODY}`, box.w); return { letter, h: lines * letter * leading, leading, wide: widest > box.w }; });
  let k = 1, sizes = measure(k); const air = (i: number) => (i ? (all[i].gap ?? 6) * Math.max(k, 0.7) : 0), total = () => sizes.reduce((sum, { h }, i) => sum + h + air(i), 0);
  while (k > 0.5 && (total() > box.h || sizes.some(({ wide }) => wide))) { k -= 0.03; sizes = measure(k); }
  // What does not fit between its limits goes up over the drawing, as far as the edge of the screen.
  let y = box.y + (from === "top" ? 0 : from === "middle" ? (total() > box.h ? Math.max(H * 0.04 - box.y, box.h - total()) : (box.h - total()) / 2) : Math.max(0, box.h - total()));
  all.forEach(({ node, title, tone, button: map }, i) => { y += air(i); if (map) button(style, node, align === "left" ? box.x : box.x + box.w / 2 - 105, y, 210); else put(style, node, { x: box.x, y, w: box.w, h: 9999 }, { size: sizes[i].letter, min: 14, family: title ? TITLE : BODY, leading: sizes[i].leading, color: tone === "gold" ? GOLD : tone === "mist" ? MIST : CREAM, align }); y += sizes[i].h; });
  return { nodes: all.map(({ node }) => node), end: y };
}
/** A moment, in the order in which a guest needs it: what it is, at what time, where and how to get there. */
const momentRows = (view: View): Row[] => {
  const { W } = view, body = clamp(W * 0.02, 17, 20), wide = isWide(view), link: Row = { key: "link", size: 19, button: true, gap: 16 }, note: Row = { key: "text", size: body, min: 15.5, leading: 1.35, gap: wide ? 18 : 12 };
  return [
    { key: "title", size: clamp(W * 0.056, 40, 64), min: 27, title: true, tone: "gold" },
    { key: "when", size: clamp(W * 0.036, 28, 42), min: 22, title: true, gap: 2 },
    { key: "place", size: clamp(W * 0.026, 23, 30), min: 19, leading: 1.25, gap: 18 },
    { key: "address", size: body, min: 15.5, tone: "mist", gap: 2 },
    // On a phone the note stays up, on the dark sky: under the button it would fall on the moon.
    ...(wide ? [link, note] : [note, link]),
  ];
};
/** The map button: gold, in the material of the frames. */
function button(style: SceneContext["style"], node: HTMLElement | null, x: number, y: number, w: number, filled = true) { style(node, { position: "absolute", left: `${x}px`, top: `${y}px`, width: `${w}px`, height: "48px", minHeight: "48px", margin: "0", padding: "0 12px", boxSizing: "border-box", font: `400 19px/48px ${BODY}`, letterSpacing: "0.02em", textAlign: "center", borderRadius: "24px", zIndex: "3", color: filled ? "#1d1748" : CREAM, background: filled ? "linear-gradient(#ffe2a6, #f0b45e)" : "rgba(20,18,64,.55)", boxShadow: filled ? "0 6px 22px rgba(8,8,34,.45), inset 0 0 0 1px rgba(255,244,214,.6)" : "inset 0 0 0 1.5px #ffd489" }); }
const veil = (c: Ink, view: View, x: number, y: number, w: number, h: number, light: number, wash = 0.5) => { if (light <= 0.01) return; const cx = x + w / 2, cy = y + h / 2, r = Math.max(w, h) * 0.72; c.save(); c.translate(cx, cy); c.scale(w / Math.max(w, h) * 1.15, h / Math.max(w, h) * 1.2); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(11,12,44,${(wash * light).toFixed(3)})`); g.addColorStop(0.55, `rgba(11,12,44,${(wash * 0.72 * light).toFixed(3)})`); g.addColorStop(1, "rgba(11,12,44,0)"); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); void view; };
/** The floor goes dark from `y` down, for the texts that lie on it. */
const dusk = (c: Ink, { W, full }: View, y: number, light: number) => { if (light <= 0.01) return; const g = c.createLinearGradient(0, y, 0, full); g.addColorStop(0, "rgba(11,12,44,0)"); g.addColorStop(0.22, `rgba(11,12,44,${(0.66 * light).toFixed(3)})`); g.addColorStop(1, `rgba(11,12,44,${(0.86 * light).toFixed(3)})`); c.fillStyle = g; c.fillRect(0, y, W, full - y); };
/** Comes in one after the other and leaves together. However many they are, the last one is whole before the section rests. */
const roll = (style: SceneContext["style"], nodes: Array<HTMLElement | null>, u: number, come: number, go: number) => { const out = part(u, go, go + 0.2), each = Math.min(0.07, 0.2 / Math.max(1, nodes.length - 1)); nodes.forEach((node, i) => { const t = part(u, come + i * each, come + 0.24 + i * each); seen(style, node, t * (1 - out), 20 * (1 - t) - 14 * out); }); return part(u, come, come + 0.3) * (1 - out); };

const countdown = stretch(3.6, 1.7, (context, view) => {
  const { text, style, facts, photo } = context, { U, x, y } = towerPlace(view), from = endOf(before("countdown", facts), facts, view, photo), left = text("left"), w = 2.5 * U, top = y + 1.76 * U, room = 1.6 * U;
  const label = clamp(U * 0.165, 15, 24), title = column(context, { x: x - w / 2, y: top + room * 0.03, w, h: room * 0.3 }, [{ key: "title", size: clamp(U * 0.32, 26, 50), title: true, tone: "gold" }]);
  // The days on a line of their own; under them, three columns with room for their names.
  style(left, { position: "absolute", left: `${x - w * 0.46}px`, top: `${title.end + room * 0.01}px`, width: `${w * 0.92}px`, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: `${(room * 0.03).toFixed(1)}px 0`, margin: "0", textAlign: "center", color: CREAM, letterSpacing: "0.02em", font: `400 ${label.toFixed(1)}px/1.25 ${BODY}`, zIndex: "2" });
  [...(left?.children ?? [])].forEach((part, i) => style(part, i ? { display: "block" } : { display: "flex", gridColumn: "1 / -1", justifyContent: "center", alignItems: "baseline", gap: "0.45em", fontSize: `${(label * 1.25).toFixed(1)}px` }));
  left?.querySelectorAll<HTMLElement>("[data-unit]").forEach((unit) => style(unit, { display: "block", font: `400 ${(unit.dataset.unit === "days" ? clamp(U * 0.5, 42, 84) : clamp(U * 0.32, 27, 54)).toFixed(1)}px/1.08 ${TITLE}`, letterSpacing: "0.03em", fontVariantNumeric: "tabular-nums", color: CREAM }));
  return {
    draw(c, u, time) { const k = clamp(u / 1.15), hour = lerp(23.1, 24, part(u, 0.7, 2.15)); if (k <= 0) from(c, time); else tower(c, view, k, time, hour, clamp((u - 2.12) / 0.48)); },
    texts(u) { roll(style, [...title.nodes, left], u, 1, 2.3); },
  };
});

/** The two stops of the ride. The first one appears in the light; from one to the other the carriage goes along the shore. */
const visit = (id: "transport" | "ceremony") => stretch(3, 1.35, (context, view) => {
  const { facts, style, photo } = context, { W, H } = view, wide = isWide(view), stops = stopsOf(facts), n = stops.indexOf(id), at = stopAt(n), from = endOf(before(id, facts), facts, view, photo), margin = W * 0.07, w = wide ? W * 0.36 : W - 2 * margin;
  const box = wide ? { x: margin, y: H * 0.1, w, h: H * 0.62 } : { x: margin, y: H * 0.045, w, h: H * 0.41 };
  const { nodes, end } = column(context, box, momentRows(view), { align: wide ? "left" : "center" });
  return {
    draw(c, u, time) {
      if (n) { const k = part(u, 0, 1), x = lerp(stopAt(n - 1), at, k); shore(c, view, stops, x, Math.sin(clamp(u) * Math.PI) ** 0.5, time); }
      else { const t = clamp(u / 0.55), k = part(u, 0.1, 1.05), paint = (o: Ink) => shore(o, view, stops, lerp(at - 5, at, k), 1 - part(u, 0.75, 1.05), time); if (t < 1) from(c, time); bloom(c, view, t, time, paint); }
      const light = part(u, 0.8, 1.05) * (1 - part(u, 1.72, 1.92)); veil(c, view, wide ? 0 : -W * 0.1, wide ? H * 0.02 : -H * 0.1, wide ? W * 0.46 : W * 1.2, wide ? end + H * 0.1 : end + H * 0.24, light, wide ? 0.74 : 0.6);
    },
    texts(u) { roll(style, nodes, u, 0.86, 1.7); },
  };
});

const reception = stretch(3.2, 1.3, (context, view) => {
  const { facts, style, photo } = context, { W, H } = view, wide = isWide(view), from = endOf(before("reception", facts), facts, view, photo), margin = W * 0.07, w = wide ? W * 0.5 : W - 2 * margin, h = H * (wide ? 0.36 : 0.37);
  const { nodes } = column(context, { x: (W - w) / 2, y: H * 0.97 - h, w, h }, momentRows(view), { from: "bottom" });
  return {
    draw(c, u, time) {
      const t = clamp(u / 0.55), paint = (o: Ink) => gate(o, view, clamp((u - 0.12) / 0.95), part(u, 1.6, 2.2), time);
      if (t < 1) from(c, time); bloom(c, view, t, time, paint);
      const light = part(u, 0.8, 1.05) * (1 - part(u, 1.75, 1.98)); dusk(c, view, H * (wide ? 0.56 : 0.6), light);
    },
    texts(u) { roll(style, nodes, u, 0.86, 1.72); },
  };
});

/** Any wall of the hall. The first one is reached through the light of the door; to the others the camera walks. */
function wall(id: SceneId, screens: number | ((facts: Facts) => number), rest: number | ((facts: Facts) => number), build: (context: SceneContext, view: View, spot: Hall) => { nodes: Array<HTMLElement | null>; veils?: { x: number; y: number; w: number; h: number; wash?: number }; walk?(u: number): number; progress(u: number): number; each?(u: number, spot: Hall): void; come?: number }) {
  return stretch(screens, rest, (context, view) => {
    const { facts, photo, style } = context, walls = wallsOf(facts), mine = inFront(walls, id), prev = before(id, facts), same = inHall(prev), from = same ? inFront(walls, prev, true) : { x: mine.x - 1.6, close: 0 }, start = same ? null : endOf(prev, facts, view, photo), length = typeof screens === "function" ? screens(facts) : screens, made = build(context, view, mine), come = made.come ?? 0.62, go = length - 1.28;
    const at = (u: number): Hall => { const k = part(u, same ? 0 : 0.05, 0.85); return { x: lerp(from.x, made.walk?.(u) ?? mine.x, k), close: lerp(from.close, mine.close, k) }; };
    return {
      draw(c, u, time) {
        const paint = (o: Ink) => hall(o, view, facts, walls, at(u), id, made.progress(u), time), t = same ? 1 : clamp(u / 0.55);
        if (t < 1) start!(c, time); bloom(c, view, t, time, paint);
        const { veils } = made; if (veils) veil(c, view, veils.x, veils.y, veils.w, veils.h, part(u, come, come + 0.25) * (1 - part(u, go, go + 0.2)), veils.wash ?? 0.55);
      },
      texts(u) { roll(style, made.nodes, u, come, go); made.each?.(u, at(u)); },
    };
  });
}
const onFloor = ({ W, H }: View) => { const wide = W > H * 0.85, w = wide ? Math.min(W * 0.56, 820) : W * 0.86; return { x: (W - w) / 2, w, wide }; };
/** The texts on the floor, under what is on the wall. */
function under(context: SceneContext, view: View, spot: Hall, rows: Row[]) { const { H } = view, { x, w } = onFloor(view), top = hallCamera(view, spot).Y(-0.12), h = H * 0.975 - top; return { ...column(context, { x, y: top, w, h }, rows, { from: "middle" }), box: { x: x - w * 0.06, y: top - 10, w: w * 1.12, h: view.full - top + 30 } }; }
const between = (facts: Facts) => Math.max(1, facts.gallery.length - 1);
const gallery = wall("gallery", (facts) => 2.3 + (facts.gallery.length - 1) * 0.62, 1, (context, view, spot) => {
  const { stage, style, facts } = context, n = facts.gallery.length, { nodes, box } = under(context, view, spot, [{ key: "title", size: clamp(view.W * 0.05, 36, 54), title: true, tone: "gold" }, { key: "text", size: clamp(view.W * 0.022, 18, 21), tone: "mist" }]), list = stage.querySelector<HTMLElement>("[data-gallery]"), buttons = [...(list?.querySelectorAll<HTMLElement>("button") ?? [])];
  if (list) { list.dataset.placed = ""; style(list, { position: "static", display: "block", margin: "0", padding: "0" }); }
  wake(facts);
  const walk = (u: number) => { const k = clamp((u - 0.95) / (0.62 * between(facts))) * (n - 1), i = Math.min(n - 1, Math.floor(k)); return spot.x + 3 * (i + part(k - i, 0.28, 1)); };
  buttons.forEach((node) => style(node, { position: "absolute", border: "0", padding: "0", background: "transparent", borderRadius: "2px", zIndex: "3" }));
  list?.querySelectorAll<HTMLElement>("img").forEach((node) => style(node, { opacity: "0", width: "100%", height: "100%" }));
  return {
    nodes, veils: { ...box, wash: 0.4 }, walk: n > 1 ? walk : undefined, progress: (u) => u,
    each(u, now) { const camera = hallCamera(view, now); buttons.forEach((node, i) => { const at = openBox(camera, i * 3, "marco"), active = Math.abs(now.x - i * 3) < 1 && u > 0.5; style(node, { left: `${at.x}px`, top: `${at.y}px`, width: `${at.w}px`, height: `${at.h}px`, visibility: active ? "visible" : "hidden", pointerEvents: active ? "auto" : "none" }); }); },
  };
});
const dress = wall("dress", 2.7, 1.1, (context, view, spot) => { const { nodes, box } = under(context, view, spot, [{ key: "title", size: clamp(view.W * 0.05, 34, 52), title: true, tone: "gold" }, { key: "text", size: clamp(view.W * 0.028, 20, 25), min: 14 }]); return { nodes, veils: box, progress: (u) => u }; });
const colors = wall("colors", 2.9, 1.5, (context, view, spot) => { const { nodes, box } = under(context, view, spot, [{ key: "title", size: clamp(view.W * 0.05, 34, 52), title: true, tone: "gold" }, { key: "text", size: clamp(view.W * 0.028, 20, 25), min: 14 }]); return { nodes, veils: box, progress: (u) => part(u, 0.45, 1.5) * 0.2 + 0.8 * clamp((u - 0.45) / 1.05) }; });
/** The texts inside the panel of a wall. */
const panel = (context: SceneContext, view: View, spot: Hall, rows: Row[]) => { const at = openBox(hallCamera(view, spot), spot.x, "liso"), low = Math.min(at.y + at.h, view.H * 0.97), top = Math.max(at.y, view.H * 0.03); return column(context, { x: at.x + at.w * 0.05, y: top + at.h * 0.06, w: at.w * 0.9, h: low - top - at.h * 0.12 }, rows, { from: "middle" }); };
const boardRows = (view: View): Row[] => [{ key: "title", size: clamp(view.W * 0.036, 32, 46), title: true, tone: "gold" }, { key: "text", size: clamp(view.W * 0.02, 20, 25), min: 14.5, gap: 12 }];
const gifts = wall("gifts", 2.8, 1.5, (context, view, spot) => ({ nodes: panel(context, view, spot, boardRows(view)).nodes, progress: (u) => clamp((u - 0.3) / 1.2) }));
const note = wall("note", 2.5, 1.1, (context, view, spot) => ({ nodes: panel(context, view, spot, boardRows(view)).nodes, progress: (u) => u }));

const rsvp = stretch(2.4, 1.4, (context, view) => {
  const { facts, text, style, photo, still, signature } = context, { W } = view, wide = isWide(view), H = view.H - (signature && !wide ? SIGNATURE_ROOM : 0), from = endOf(before("rsvp", facts), facts, view, photo), field = text("field"), yes = text("yes"), no = text("no"), novi = text("novi"), w = wide ? Math.min(W * 0.36, 460) : W * 0.86, x = wide ? W * 0.06 : (W - w) / 2, align = wide ? "left" as const : "center" as const, controls = field ? 48 + 12 + 48 : novi ? (wide ? 190 : 236) + (facts.guest.length > 26 ? 34 : 0) : 0;
  const body = clamp(W * 0.026, 19, 22), footer = text("footer"), foot = footer ? 34 : 0, ask = (() => { let size = body; while (size > 14 && [...Object.values(said), "Ya tenemos tu nombre, solo falta tu respuesta"].some((words) => wrap(words, `400 ${size}px ${BODY}`, 9999).widest > w)) size -= 0.5; return size; })(), space = wide ? H * 0.8 - controls - foot - 8 : Math.max(novi ? 48 : 0, H * (novi ? 0.46 : 0.42) - controls - foot - 8), head = column(context, { x, y: wide ? H * 0.12 : H * 0.975 - controls - foot - 8 - space, w, h: space }, [{ key: "title", size: novi && !wide ? clamp(W * 0.06, 36, 50) : clamp(W * 0.06, 42, 58), title: true, tone: "gold" }, { key: "deadline", size: body, gap: 2 }, { key: "status", size: ask, min: 14, gap: 10 }], { align, from: wide ? "middle" : "bottom" });
  let y = head.end + 10;
  if (field) { style(field, { position: "absolute", left: `${x}px`, top: `${y}px`, width: `${w}px`, maxWidth: "none", height: "48px", minHeight: "48px", margin: "0", padding: "0 20px", boxSizing: "border-box", border: "0", borderRadius: "24px", font: `400 19px/48px ${BODY}`, color: "#1d1748", background: "#fff7e6", boxShadow: "inset 0 0 0 2px #f0b45e", textAlign: "center", zIndex: "3" }); y += 60; const half = (w - 12) / 2; button(style, yes, x, y, half); button(style, no, x + half + 12, y, half, false); y += 48; }
  if (novi) { style(novi, { position: "absolute", left: `${x}px`, top: `${y}px`, width: `${w}px`, maxHeight: `${controls}px`, overflowY: "auto", color: CREAM, font: `400 18px/1.35 ${BODY}`, textAlign: align, zIndex: "3" }); y += controls; }
  put(style, footer, { x, y: y + 8, w, h: 30 }, { size: body, min: 15, family: TITLE, leading: 1.3, color: GOLD, align });
  // The answer in Novi is taller: the steps go up a little and the night falls from its title down.
  const lift = novi && !wide ? clamp((700 - H) / 100) * 26 + 22 : 0, dark = lift ? parseFloat(head.nodes[0]!.style.top) - 0.09 * H : 0;
  let answer: { from: number; coming: boolean } | null = null;
  return {
    draw(c, u, time) {
      const t = clamp(u / 0.6), paint = (o: Ink) => steps(o, view, part(u, 0.2, 1.4), time, lift, answer && { at: still ? 9 : (performance.now() - answer.from) / 1000, coming: answer.coming });
      if (t < 1) from(c, time); bloom(c, view, t, time, paint);
      if (lift) dusk(c, view, dark, part(u, 0.75, 1.05)); else veil(c, view, wide ? -W * 0.08 : -W * 0.15, wide ? H * 0.05 : H * 0.6, wide ? W * 0.56 : W * 1.3, wide ? H * 0.95 : H * 0.55, part(u, 0.75, 1.05), 0.66);
    },
    texts(u) { roll(style, [...head.nodes, field, yes, no, novi, footer], u, 0.78, 9); },
    reply(sent) { answer = { from: performance.now() - (sent.settled ? 9000 : 0), coming: sent.coming }; },
  };
});

/** The whole night, in one shot. */
export const scenes: Scenes = { cover, message, date, countdown, transport: visit("transport"), ceremony: visit("ceremony"), reception, gallery, dress, colors, gifts, note, rsvp };
