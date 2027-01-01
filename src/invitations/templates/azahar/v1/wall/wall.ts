/** The wall of every section: one hour of the day, one pair of branches, and who paints it again when something changes. */
import type { SceneContext } from "@/invitations/kit/scenes/stage";
import type { WeddingFacts } from "@/invitations/kit/scenes/wedding";
import { sectionsOf, type SectionId } from "../copy";
import { grow, plan, type Plan } from "./branches";
import { clamp, isWide, lerp, load, part, picture, put, seen, waiting } from "./common";
import { BODY, DISPLAY, INK, type Placed } from "./layout";
import { illuminate, painterFor, plant, release, Relief, upload, type Figure, type Light, type Painter } from "./relief";

export type C = SceneContext<WeddingFacts>;
const g = Math.PI / 180;

/** The wall and the branches, before any scene. It fails where the browser cannot light a wall, and the page stays readable. */
export async function ready() {
  const [plaster] = await Promise.all([load("plaster"), load("branches")]);
  if (!picture("branches") || !painterFor(plaster)) throw new Error("This browser cannot light the wall");
}

/* The hour of the wall, from the morning of the cover to the night of the answer. */
const HOURS: Array<{ t: number } & Light> = [
  { t: 0, az: 158 * g, el: 21 * g, sun: [1.24, 1.08, 0.86], sky: [0.46, 0.445, 0.45] },
  { t: 0.9, az: 142 * g, el: 25 * g, sun: [1.26, 1.13, 0.94], sky: [0.48, 0.465, 0.465] },
  { t: 1.45, az: 95 * g, el: 34 * g, sun: [1.24, 1.16, 1.02], sky: [0.5, 0.487, 0.48] },
  { t: 2, az: 48 * g, el: 26 * g, sun: [1.28, 1.1, 0.86], sky: [0.465, 0.45, 0.45] },
  { t: 2.28, az: 37 * g, el: 22 * g, sun: [1.12, 0.88, 0.62], sky: [0.42, 0.405, 0.43] },
  { t: 2.44, az: 33 * g, el: 20 * g, sun: [0.96, 0.7, 0.47], sky: [0.385, 0.375, 0.425] },
  { t: 2.62, az: 29 * g, el: 19 * g, sun: [1.24, 0.88, 0.57], sky: [0.415, 0.4, 0.43] },
  { t: 3, az: 20 * g, el: 17 * g, sun: [1.4, 0.93, 0.55], sky: [0.42, 0.41, 0.44] },
  { t: 3.14, az: 17 * g, el: 14 * g, sun: [0.85, 0.5, 0.3], sky: [0.4, 0.42, 0.52] },
  { t: 3.35, az: 150 * g, el: 28 * g, sun: [0.1, 0.14, 0.225], sky: [0.145, 0.18, 0.27] },
  { t: 4, az: 150 * g, el: 28 * g, sun: [0.1, 0.14, 0.225], sky: [0.135, 0.17, 0.26] },
];
type Tone = [number, number, number];
const mix = (a: Tone, b: Tone, k: number) => a.map((v, i) => lerp(v, b[i], k)) as Tone;
function lightAt(t: number): Light {
  let i = 0; while (i < HOURS.length - 2 && HOURS[i + 1].t < t) i++;
  const a = HOURS[i], b = HOURS[i + 1], k = part(t, a.t, b.t), sky = mix(a.sky, b.sky, k);
  if (b.az - a.az <= 1.5) return { az: lerp(a.az, b.az, k), el: lerp(a.el, b.el, k), sun: mix(a.sun, b.sun, k), sky };
  // Between the sun and the moon the light does not turn: one goes out and the other comes in.
  return k < 0.75 ? { ...a, sun: mix(a.sun, [0, 0, 0], k / 0.75), sky } : { ...b, sun: mix([0, 0, 0], b.sun, (k - 0.75) * 4), sky };
}
/** When each section starts. The ones an order does not have leave their time to the one before. */
const STARTS: Record<SectionId, number> = { cover: 0, message: 0.22, story: 0.4, figures: 0.58, gallery: 0.82, date: 1.05, ceremony: 1.85, reception: 2.3, dress: 2.52, gifts: 2.68, note: 2.84, rsvp: 3 };

/* Every section shares the hour and how far the branches have come down, so the wall is not cut between one and the next. */
type Panel = { section: HTMLElement; draw(light: Light, glow: number): void; index: number; from: number; until: number; /** The lights of this section: where they are and how bright. */ bulbs(): number[][]; release(): void };
const panels = new Map<number, Panel>();
/** The texts that appear as the branches go by. */
const watched = new Map<Element, () => void>();
let page: Element | null = null, t = 0, opens = 0, reached = 0, join = 0, bloom = 0, last = 1, frame = 0, before = 0, still = false, slow = 0, quality = 1, detail = 1, sharp = 0, listening = false;
/** What the guest answered. On a yes the two branches cross and flower. */
let answered: "" | "yes" | "no" = "";
/** `settled`: it was answered before, so the branches are already together. */
export function answer(value: "" | "yes" | "no", settled = false) {
  answered = value;
  if (settled) join = bloom = value === "yes" ? 1 : 0;
  wake();
}
/** The hour, and how far down the branches should be, for what has been scrolled. */
function goal() {
  let hour = 0, down = 1.04; const tall = innerHeight;
  for (const { section, index, from, until } of panels.values()) {
    const { top, height } = section.getBoundingClientRect(), travel = Math.max(1, height - tall), end = index === last;
    const p = index === 0 ? clamp(-top / (travel + tall * 0.25)) : still ? clamp((tall * 0.55 - top) / (tall * 0.55)) : clamp((tall * 0.75 - top) / (tall * 0.75 + travel));
    if (p > 0 || index === 0) hour = Math.max(hour, lerp(from, until, p));
    if (!index || top >= tall) continue;
    down = Math.max(down, still ? index + (end ? 0.92 : 1.04) : top > 0 ? index + 0.04 + 0.62 * (1 - top / tall) : index + 0.66 + (end ? 0.26 * clamp((-top / travel) * 1.7) : 0.38 * clamp(-top / travel)));
  }
  return { hour, down: answered === "yes" && panels.has(last) && down > last + 0.3 ? last + 0.92 : down };
}
const towards = (value: number, end: number, step: number) => (value < end ? Math.min(end, value + step) : Math.max(end, value - step));
function step(now: number) {
  // A frame can carry an hour from before it was asked for.
  const dt = Math.min(250, Math.max(0, now - before)); before = now; frame = 0;
  // A phone that cannot follow paints the light with less detail while it moves, and with all of it when it stops.
  if (dt > 45) slow++; else if (slow) slow -= 0.25;
  if (slow > 14 && quality > 0.55) { quality *= 0.8; slow = 0; }
  const { hour, down } = goal(), yes = answered === "yes" ? 1 : 0;
  t = still || Math.abs(hour - t) < 0.0008 ? hour : t + (hour - t) * (1 - Math.exp(-dt / 150));
  opens = still ? 1 : Math.min(1, opens + dt / 3400);
  // The branches grow downwards and do not go back. Only the last flowers close, to answer again.
  const until = Math.max(reached, down > 1.05 ? down : 1.04 * part(opens, 0, 1));
  reached = still || until - reached < 0.0006 ? until : reached + (until - reached) * (1 - Math.exp(-dt / 240));
  if (still) join = bloom = yes;
  else if (yes) { join = towards(join, 1, dt / 1500); if (join > 0.55) bloom = towards(bloom, 1, dt / 2600); }
  else { bloom = towards(bloom, 0, dt / 900); if (bloom < 0.3) join = towards(join, 0, dt / 1100); }
  detail = quality; clearTimeout(sharp); paintAll();
  frame = panels.size && !still && (t !== hour || opens < 1 || reached !== until || join !== yes || bloom !== yes) ? requestAnimationFrame(step) : 0;
  if (!frame && quality < 1) sharp = window.setTimeout(() => { if (!frame) { detail = 1; paintAll(); } }, 160);
}
function paintAll() {
  for (const [stage, show] of watched) if (stage.isConnected) show(); else watched.delete(stage);
  const light = lightAt(t), k = part(opens, 0.08, 1);
  if (k < 1) { light.el = lerp(84 * g, light.el, k); light.az = lerp(light.az - 60 * g, light.az, k); light.sun = light.sun.map((v) => v * lerp(0.62, 1, k)) as Tone; }
  for (const [i, panel] of panels) if (!panel.section.isConnected || !panel.section.querySelector("canvas")) { panel.release(); panels.delete(i); }
  if (!panels.size) { removeEventListener("scroll", wake); listening = false; return; }
  const glow = 0.13 * part(reached, last + 0.6, last + 0.9) + 0.87 * part(bloom, 0.05, 0.9);
  for (const panel of panels.values()) { const { top, bottom } = panel.section.getBoundingClientRect(); if (top < innerHeight * 1.05 && bottom > -20) panel.draw(light, glow); }
}
export function wake() { if (!frame && panels.size) { before = performance.now(); frame = requestAnimationFrame(step); } }
/** Another invitation on the same page starts from the morning again. */
function open(root: Element | null) {
  if (root === page) return;
  page = root; t = opens = reached = join = bloom = 0; answered = ""; watched.clear();
  for (const panel of panels.values()) panel.release();
  panels.clear();
}

/** Calls `show` with how far the branches are in this section, each time they move. */
export function follow(x: C, id: SectionId, show: (here: number) => void) { const index = sectionsOf(x.facts).indexOf(id); watched.set(x.stage, () => show(reached - index)); }
/** Brings in these texts when the branches get to their height. */
export const reveal = (x: C, id: SectionId, texts: Array<[Element | null, number]>, also = () => {}) => follow(x, id, (here) => { also(); for (const [element, y] of texts) seen(x.style, element, part(here, y / x.full - 0.26, y / x.full - 0.02)); });

export const upper = (text: string) => text.toLocaleUpperCase("es");
type Carved = { text: string; x: number; y: number; size: number; air?: number };
const pen = (size: number, air: number) => { const c = document.createElement("canvas").getContext("2d")!; c.font = `400 ${size}px ${DISPLAY}`; c.letterSpacing = `${size * air}px`; return c; };
/** Carves a line centered on `x`, standing on `y`. */
export function engrave(m: Relief, { text, x, y, size, air = 0.04 }: Carved, deep = 1) {
  const c = pen(size, air), w = c.measureText(text).width - size * air;
  m.carve({ x: x - w / 2 - 8, y: y - size * 1.15, w: w + 18, h: size * 1.5 }, (o) => { o.font = c.font; o.letterSpacing = c.letterSpacing; o.fillText(text, x - w / 2, y); }, (d) => -Math.max(0, Math.min(d, size * 0.07 + 1)) * 1.15 * deep, true);
}
/** The width of a carved line for each pixel of its letter. */
export const widthOf = (text: string, air = 0.04) => pen(100, air).measureText(text).width / 100;

type Wall = {
  /** Carves what never moves: letters, niches and frames. */
  build(m: Relief): void;
  /** What grows over it when the branches get there, and the drawings it needs. */
  figures?(here: number): Figure[]; needs?: string[];
  bulbs?(here: number): number[][];
  /** The wash of color of the carved letters. */
  tint?: Tone;
};
/** The lights that reach this section, also the ones next to it: that is how their light crosses from one to the other. */
const nearLights = (index: number, L: number, tall: number) => [index - 1, index, index + 1].flatMap((i) => panels.get(i)?.bulbs().map(([a, b, k, r]) => [a, b + (i - index) * L, k, r]) ?? []).filter(([, y, k]) => k > 0.004 && y > -300 && y < tall + 300).slice(0, 12);
/** What every section does: it carves its wall, puts the branches over it and lights it again when something changes. Returns how to carve it again. */
export function wall(x: C, id: SectionId, { build, figures, needs = [], bulbs = () => [], tint = [0.72, 0.55, 0.4] }: Wall) {
  open(x.stage.closest("main")); still = x.still;
  const sections = sectionsOf(x.facts), index = sections.indexOf(id), o = x.canvas(), section = x.stage.parentElement!, scale = Math.min(2, devicePixelRatio || 1, Math.max(1, 1300 / x.W));
  const p: Plan = plan(x), crossing = { x: p.crossing.x, y: p.crossing.y - index * p.L }, glowReach = isWide(x) ? 400 : 270;
  let m: Relief | null = null, drawn = ""; last = sections.length - 1;
  o.fillStyle = "#d9d0c1"; o.fillRect(0, 0, x.W, x.full);
  const carve = (painter: Painter) => { if (m) release(m); m = new Relief(x.W, x.full, scale); build(m); upload(painter, m); drawn = ""; };
  const panel: Panel = {
    section, index, from: STARTS[id], until: STARTS[sections[index + 1]] ?? 4, bulbs: () => bulbs(reached - index),
    release() { if (m) release(m); m = null; },
    draw(light, glow) {
      const painter = painterFor(picture("plaster")), atlas = picture("branches"); if (!painter || !atlas) return;
      if (m?.owner !== painter) carve(painter);
      const wall = m!, figs = figures?.(reached - index) ?? [], stamp = [Math.min(reached, index + 1.4).toFixed(4), join.toFixed(3), bloom.toFixed(3), figs.map(({ growth }) => growth.toFixed(3))].join();
      if (stamp !== drawn) { drawn = stamp; const { stems, pieces } = grow(p, index, x.full, reached, part(join, 0, 1), bloom); plant(painter, wall, atlas, stems, pieces, figs); }
      o.drawImage(illuminate(painter, wall, index * p.L, section.firstElementChild!.getBoundingClientRect().top, light, { ...crossing, k: glow * 0.95, reach: glowReach }, scale * detail, tint, nearLights(index, p.L, x.full)), 0, 0, x.W, x.full);
    },
  };
  panels.get(index)?.release(); panels.set(index, panel);
  if (!listening) { listening = true; addEventListener("scroll", wake, { passive: true }); }
  // Carved before it is on screen, so the scroll does not wait for it.
  setTimeout(() => { const painter = o.canvas.isConnected && !m && panels.get(index) === panel ? painterFor(picture("plaster")) : null; if (painter) carve(painter); });
  // The drawings of this section may still be on their way: it is painted now, and again when they arrive.
  const missing = () => needs.some((name) => !picture(name));
  if (missing()) { const arrived = () => { if (!o.canvas.isConnected) waiting.delete(arrived); else if (!missing()) { waiting.delete(arrived); drawn = ""; wake(); } }; waiting.add(arrived); }
  wake();
  return () => { const painter = painterFor(picture("plaster")); if (painter) carve(painter); wake(); };
}
type Box = { x: number; y: number; w: number; h: number };
export const setText = (x: C, key: string, box: Box, size: number, look: { display?: boolean; color?: string; leading?: number; min?: number; align?: "left" | "center" | "right" } = {}) => put(x.style, x.text(key), box, { size, min: look.min ?? 15, family: look.display ? DISPLAY : BODY, weight: look.display ? 400 : 500, leading: look.leading ?? 1.35, color: look.color ?? INK, align: look.align ?? "center" });
export const button = (x: C, element: HTMLElement | null, box: Box, { solid = false, color = INK, size = 17.5 } = {}) => x.style(element, { position: "absolute", left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px`, display: "grid", placeItems: "center", font: `500 ${size}px/1 ${BODY}`, letterSpacing: ".02em", color: solid ? "#3b3026" : color, background: solid ? "#f0dfc2" : "transparent", border: `1px solid ${color}`, borderRadius: "999px", zIndex: "3", pointerEvents: "auto", padding: "0" });
/** A text longer than the screen is read by going down: it rises between `top` and `bottom` while what is carved stays. */
export function rising(x: C, keys: string[], { top, bottom, over }: { top: number; bottom: number; over: number }) {
  const section = x.stage.parentElement!, rows = keys.flatMap((key) => { const element = x.text(key); return element ? [{ element, y: element.offsetTop }] : []; });
  section.dataset.long = "";
  // With less motion every section is one screen, so this one asks for the room it needs.
  if (x.still) x.style(section, { height: `${x.full * 1.3 + over * 1.3}px` });
  return () => {
    const { top: at, height } = section.getBoundingClientRect(), gone = over * clamp((-at - x.full * 0.08) / Math.max(1, height - x.full * 1.3));
    for (const { element, y } of rows) { const from = top - y + gone, until = bottom - y + gone, veil = `linear-gradient(#0000 ${from - 2}px, #000 ${from + 20}px, #000 ${until - 20}px, #0000 ${until + 2}px)`; x.style(element, { transform: `translateY(${(-gone).toFixed(1)}px)`, maskImage: veil, webkitMaskImage: veil }); }
  };
}
/** Puts the texts of a column already measured, and brings them in as the branches go by. */
export function arrange(x: C, id: SectionId, rows: Record<string, Placed>, more: Array<[Element | null, number]> = [], also = () => {}) {
  const coming: Array<[Element | null, number]> = [];
  for (const row of Object.values(rows)) {
    const element = x.text(row.k); if (!row.size || !element) continue;
    x.style(element, { position: "absolute", left: `${(x.W - row.w) / 2 - 1}px`, top: `${row.y}px`, width: `${Math.ceil(row.w) + 2}px`, maxWidth: "none", margin: "0", font: `${row.display ? 400 : 500} ${row.size.toFixed(2)}px/${row.leading ?? 1.35} ${row.display ? DISPLAY : BODY}`, color: row.color ?? INK, textAlign: row.align ?? "center", zIndex: "2" });
    coming.push([element, Math.min(row.y + row.h * 0.5, x.full * 0.72)]);
  }
  reveal(x, id, [...coming, ...more], also);
}
