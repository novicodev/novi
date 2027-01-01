/**
 * Where everything goes in each section. The wall, the texts and the branches
 * read it from here, so the branches go around exactly what is there. The
 * texts are measured here, with the same words the page has.
 */
import type { SceneContext } from "@/invitations/kit/scenes/stage";
import type { WeddingFacts } from "@/invitations/kit/scenes/wedding";
import { sceneCopy, stagedCopy, type SectionId } from "../copy";
import { isWide, wrap } from "./common";

export const DISPLAY = '"Marcellus", Georgia, serif', BODY = '"Alegreya Sans", system-ui, sans-serif', INK = "#46382d", SOFT = "#5d4b39", CREAM = "#f3e6d2";
type X = SceneContext<WeddingFacts>;
/** A row of the column: a text (`size`) or room for something carved (`tall`). `before` is the air over it. */
type Row = { k: string; before?: number; size?: number; min?: number; w?: number; display?: boolean; color?: string; leading?: number; align?: "left" | "center"; tall?: number };
export type Placed = Row & { y: number; h: number; w: number; size: number };
export type Column = { rows: Record<string, Placed>; top: number; bottom: number; k: number; /** What does not fit not even with the smallest letter: it is read by going down. */ over: number };

/** Puts a column from top to bottom, and lowers the letter of all of it until it fits. The longest answers go a little smaller, and take the room of what is carved, or with `rising` they are read by going down. */
function column(x: X, id: SectionId, rows: Row[], top: number, bottom: number, rise = 0.44, rising = false): Column {
  const says: Record<string, string> = { ...sceneCopy(x.facts)[id], ...stagedCopy(x.facts)[id] }, present = rows.filter((f) => f.tall || says[f.k]), tablet = !isWide(x) && x.W > 600 ? 1.32 : 1; let k = 1, r: Placed[] = [];
  for (;; k -= 0.035) {
    const tight = k < 0.6; let y = 0; r = present.map((f, i) => {
      const w = f.w ?? x.W * 0.74, before = i ? (f.before ?? 0) * Math.max(k, tight ? 0.78 : 0.82) : 0; if (f.tall) { const h = f.tall * (f.k === "#colors" ? Math.max(0.85, k) : Math.max(tight ? 0.3 : 0.58, k ** 1.5)); y += before; const p = { ...f, w, size: 0, y, h }; y += h; return p; }
      let size = Math.max(tight ? Math.min(14.5, f.min ?? 16) : f.min ?? 16, f.size! * k * tablet), h = 0; const letter = f.display ? DISPLAY : BODY, weight = f.display ? 400 : 500, leading = f.leading ?? 1.35;
      for (;;) { const m = wrap(says[f.k], `${weight} ${size}px ${letter}`, w); h = m.lines * size * leading; if (m.widest <= w || size <= 14) break; size *= 0.96; }
      y += before; const p = { ...f, w, size, y, h }; y += h; return p;
    });
    if (y <= bottom - top || k < (rising ? 0.6 : 0.42)) { const free = Math.max(0, bottom - top - y), from = top + free * rise; return { k, over: Math.max(0, y - bottom + top), top: from, bottom: from + y, rows: Object.fromEntries(r.map((p) => [p.k, { ...p, y: p.y + from }])) }; }
  }
}
const memory = new Map<string, unknown>(); let owner = "";
/** Each one is worked out once for a size and a wedding. */
function keep<T>(x: X, k: string, make: () => T): T { const q = [x.W, x.H, x.full, JSON.stringify(x.facts)].join(); if (q !== owner) { memory.clear(); owner = q; } if (!memory.has(k)) memory.set(k, make()); return memory.get(k) as T; }

/** The medallion with the initials, or the photo in its oval, and the message under it. */
export const messageLayout = (x: X) => keep(x, "message", () => {
  const { W, H, facts } = x, wide = isWide(x), ry = facts.portrait ? Math.min(H * 0.21, W * 0.4) : Math.min(H * 0.145, W * 0.29), w = wide ? Math.min(660, W * 0.5) : W * 0.68;
  const c = column(x, "message", [{ k: "#medal", tall: ry * 2 + 28 }, { k: "message", before: wide ? 66 : 60, size: wide ? 33 : 27, min: 17, display: true, leading: 1.36, w }, { k: "hosts", before: 26, size: wide ? 21 : 19.5, min: 17, color: SOFT, leading: 1.42, w }], H * 0.07, H - 74, 0.44, true);
  const m = c.rows["#medal"], tall = m.h / 2 - 14; return { ...c, cx: W / 2, cy: m.y + m.h / 2, ry: tall, rx: tall * 0.8 };
});
export const storyLayout = (x: X) => keep(x, "story", () => {
  const { W, H } = x, wide = isWide(x), w = wide ? Math.min(620, W * 0.5) : W * 0.68;
  return { w, ...column(x, "story", [{ k: "title", size: wide ? 42 : 34, display: true, w }, { k: "story", before: 26, size: wide ? 30 : 26, min: 18, leading: 1.46, w, align: "left" }], H * 0.075, H - 74) };
});
export type Frame = { x: number; y: number; w: number; h: number; arch: boolean };
/** The photos in their frames, from one to eight. */
export const galleryLayout = (x: X) => keep(x, "gallery", () => {
  const { W, H, facts } = x, wide = isWide(x), n = Math.min(8, facts.gallery.length), perRow = (wide ? [[1], [2], [3], [4], [3, 2], [3, 3], [4, 3], [4, 4]] : [[1], [1, 1], [1, 2], [2, 2], [2, 1, 2], [2, 2, 2], [2, 3, 2], [3, 2, 3]])[n - 1];
  const top = H * (wide ? 0.17 : 0.135), tall = H * 0.95 - top, sep = wide ? 58 : n < 4 ? 34 : 26, usable = wide ? Math.min(W * 0.78, 1060) : W * 0.8, weight = perRow.map((k) => (!wide && n === 3 ? (k === 1 ? 1.5 : 1) : 1)), sum = weight.reduce((a, b) => a + b, 0), frames: Frame[] = []; let y = top;
  const heights = perRow.map((k, i) => { const h = Math.min(((tall - sep * (perRow.length - 1)) * weight[i]) / sum, ((usable - sep * (k - 1)) / k) * 1.25, wide ? 500 : 460); return h; }), spare = tall - heights.reduce((a, b) => a + b, 0) - sep * (perRow.length - 1); y += Math.max(0, spare) * 0.4;
  perRow.forEach((k, i) => { const h = heights[i], w = h * 0.8, two = !wide && n === 2; for (let j = 0; j < k; j++) frames.push({ x: two ? W * (i ? 0.89 : 0.11) - (i ? w : 0) : W / 2 + (j - (k - 1) / 2) * (w + sep) - w / 2, y: y + (wide && k > 1 ? (j % 2 ? 14 : -10) : 0), w, h, arch: (i + j) % 2 === 0 }); y += h + sep; });
  return { frames, usable, display: H * (wide ? 0.05 : 0.045) };
});
/** The lights hung from branch to branch, and the hour and the place under them. */
export const receptionLayout = (x: X) => keep(x, "reception", () => {
  const { W, H, facts } = x, wide = isWide(x), digits = wide ? 150 : Math.min(118, W * 0.29), w = wide ? 560 : W * 0.74;
  const c = column(x, "reception", [{ k: "#lights", tall: H * (wide ? 0.25 : 0.27) }, { k: "title", before: 0, size: wide ? 34 : 29, display: true, color: SOFT, w }, { k: "#hour", before: 6, tall: digits }, { k: "half", before: 0, size: 19, color: SOFT, w }, { k: "place", before: 18, size: wide ? 38 : 31, display: true, leading: 1.18, w }, { k: "address", before: 8, size: 19, w, leading: 1.35 }, ...(facts.reception.map ? [{ k: "#link", before: 22, tall: 50 }] : [])], H * 0.03, H * 0.95, 0.3);
  const y = c.rows["#lights"].y, L = c.rows["#lights"].h, nails = wide ? [0.02, 0.35, 0.65, 0.98] : [0.045, 0.52, 0.955], m = wide ? Math.min(W * 0.4, 500) : W / 2, X = (f: number) => W / 2 + (f - 0.5) * 2 * m;
  const tips = nails.map((f, i) => ({ x: X(f), y: y + L * (i === 0 || i === nails.length - 1 ? 0.13 : 0.02) })), bulbs: Array<{ x: number; y: number }> = [], every = 4;
  const cable = tips.slice(1).flatMap((b, i) => { const a = tips[i], sag = L * 0.36, p = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + sag * 4 * t * (1 - t) }); for (let j = 0; j < every; j++) bulbs.push(p((j + 0.5) / every)); return Array.from({ length: 25 }, (_, j) => p(j / 24)); });
  return { ...c, cable, bulbs, bulb: wide ? 17 : 14, tips };
});
export const dressLayout = (x: X) => keep(x, "dress", () => {
  const { W, H, facts } = x, wide = isWide(x), w = wide ? 560 : W * 0.7, swatches = facts.colors?.known.length ?? 0, perRow = wide ? 7 : swatches === 4 ? 4 : swatches > 6 ? 4 : 3, rows = Math.ceil(swatches / perRow), rowTall = wide ? 92 : 84, code = Boolean(facts.dress);
  const c = column(x, "dress", [{ k: "#figure", tall: Math.min(H * (wide ? 0.4 : 0.42) * (facts.colors ? 1 : 1.12), W * (facts.colors ? 0.86 : 0.95)) }, { k: "title", before: 24, size: code ? (wide ? 25 : 22) : wide ? 42 : 35, display: true, color: code ? SOFT : INK, w }, { k: "code", before: 0, size: wide ? 46 : 38, display: true, leading: 1.2, w }, { k: "note", before: 4, size: wide ? 21 : 20, w }, { k: "colors", before: 24, size: wide ? 20 : 18.5, color: SOFT, w }, ...(swatches ? [{ k: "#colors", before: 10, tall: rows * rowTall }] : []), { k: "written", before: 4, size: 21, display: true, w }], H * 0.035, H * 0.955);
  const f = c.rows["#figure"]; return { ...c, w, perRow, swatchRows: rows, fig: { x: W / 2, y: f.y + f.h, h: f.h, w: (f.h * 527) / 560 } };
});
export const RATIO: Record<string, number> = { envelope: 440 / 305, gift: 377 / 400, glasses: 430 / 420, kite: 307 / 430 };
export const giftsLayout = (x: X) => keep(x, "gifts", () => {
  const { W, H, facts } = x, wide = isWide(x), w = wide ? 560 : W * 0.69, n = facts.gifts?.mode === "cash_envelopes" || facts.gifts?.mode === "transfer" ? "envelope" : "gift", fw = Math.min(W * (n === "envelope" ? 0.72 : 0.54), H * (n === "envelope" ? 0.5 : 0.38), 340);
  const c = column(x, "gifts", [{ k: "#figure", tall: fw / RATIO[n] }, { k: "title", before: wide ? 98 : 88, size: wide ? 44 : 36, display: true, leading: 1.18, w }, { k: "details", before: 14, size: wide ? 25 : 23, min: 18, leading: 1.42, w }, ...(facts.giftList ? [{ k: "#link", before: 26, tall: 50 }] : [])], H * 0.07, H * 0.93);
  const f = c.rows["#figure"]; return { ...c, n, fig: { x: W / 2, y: f.y + f.h, h: f.h, w: f.h * RATIO[n] } };
});
export const noteLayout = (x: X) => keep(x, "note", () => {
  const { W, H, facts } = x, wide = isWide(x), w = wide ? 500 : W * 0.63, n = facts.children === "welcome" ? "kite" : facts.children ? "glasses" : "", fh = Math.min(H * 0.27, W * 0.52, 250);
  const c = column(x, "note", [...(n ? [{ k: "#figure", tall: fh }] : []), { k: "title", before: 74, size: wide ? 34 : 29, display: true, leading: 1.2, w }, { k: "children", before: 18, size: wide ? 24 : 22, min: 18, leading: 1.4, w }, { k: "note", before: 16, size: wide ? 22 : 20.5, min: 17, leading: 1.45, w }], H * (n ? 0.055 : 0.12), H * 0.9);
  const f = c.rows["#figure"], top = c.rows.title.y - 36; return { ...c, n, plaque: { x: W / 2 - w / 2 - W * (wide ? 0 : 0.055) - (wide ? 44 : 0), y: top, w: w + (wide ? 88 : W * 0.11), h: c.bottom - top + 38 }, fig: f && { x: W / 2, y: f.y + f.h, h: f.h, w: f.h * RATIO[n] } };
});
