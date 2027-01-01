/**
 * Two branches, one for each of them: orange blossom on the left and jasmine on the
 * right. They start far apart, come down the whole invitation getting closer, and only
 * touch when the guest says yes. Here is where they go and what grows from them.
 */
import type { SceneContext } from "@/invitations/kit/scenes/stage";
import type { WeddingFacts } from "@/invitations/kit/scenes/wedding";
import { sectionsOf, type SectionId } from "../copy";
import { isWide, part } from "./common";
import { dressLayout, galleryLayout, giftsLayout, messageLayout, noteLayout, receptionLayout } from "./layout";
import type { Piece, Stem } from "./relief";

type P = [number, number];
/** What grows from a branch: where along it, and how long it takes. */
type Sprout = Omit<Piece, "growth"> & { s: number; long: number; flower?: "a" | "b"; opened?: boolean; /** A flower of the ending, where the two cross. */ last?: boolean };
type Stalk = { points: Array<Stem & { s: number }>; s0: number };
export type Plan = { L: number; stalks: Stalk[]; sprouts: Sprout[]; steps: number[][]; crossing: { x: number; y: number }; u: number };
type Size = { W: number; H: number; full: number };

/** Where things go in the sections the branches have to go around. */
export function dateLayout(x: Size & { facts: WeddingFacts }) { const { W, H } = x, wide = isWide(x), lower = x.facts.countdown ? 0 : H * 0.06, r = wide ? Math.min(190, H * 0.26) : Math.min(W * 0.385, H * 0.235), cy = lower + (wide ? H * 0.38 : Math.max(H * 0.36, r + 44)); return { wide, r, cy, month: cy + r + (wide ? 34 : H * 0.05), countdown: Math.min(H - 82, cy + r + (wide ? 96 : H * 0.05 + 58)) }; }
/** A very long address makes the niche taller. */
export function niche(x: Size & { facts: WeddingFacts }) { const { W, H, facts: { ceremony } } = x, long = (ceremony ? ceremony.name.length + ceremony.address.length : 0) > 150, wide = isWide(x), w = Math.min(wide ? 410 : W * 0.72, 420, H * 0.56), r = w / 2, room = H * 0.93 - r - w * 0.34 - 178, top = long ? H * 0.055 : Math.max(H * 0.085, Math.min(H * 0.17, room)), foot = Math.min(H * (long ? 0.955 : 0.94), top + w * (long ? 2.3 : 1.95)); return { long, wide, w, r, cx: W / 2, top, foot, cy: top + r }; }
export function figuresLayout(x: Size, amount: number) {
  const { W, H } = x, wide = isWide(x), top = H * (wide ? 0.13 : 0.115), row = (H * 0.985 - top) / Math.max(1, amount), t = Math.min(wide ? 210 : W * 0.43, row * 0.8, 230), d = wide ? Math.min(W * 0.15, 190) : W * 0.215;
  return Array.from({ length: amount }, (_, i) => { const side = i % 2 ? 1 : -1; return { side, t, x: W / 2 + side * d, foot: top + row * (i + 0.5) + t * 0.46, text: { x: wide ? (side < 0 ? W / 2 - d + t * 0.72 : W / 2 + d - t * 0.72 - 300) : side < 0 ? W * 0.535 : W * 0.125, w: wide ? 300 : W * 0.34, y: top + row * i, h: row } }; });
}
export function crossing(x: Size) { const { W, H } = x; return { x: W / 2, y: H * (isWide(x) ? 0.76 : 0.745) }; }

/** A smooth curve through the points, in equal steps. */
function curve(p: P[], step = 5) {
  const o: P[] = [], q = [p[0], ...p, p.at(-1)!];
  for (let i = 1; i < q.length - 2; i++) { const [a, b, c, d] = [q[i - 1], q[i], q[i + 1], q[i + 2]], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 3)); for (let j = 0; j < n; j++) { const t = j / n, f = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); o.push([f(0), f(1)]); } }
  o.push(p.at(-1)!); const r: Array<{ x: number; y: number; s: number }> = [{ x: o[0][0], y: o[0][1], s: 0 }]; let s = 0, missing = step;
  for (let i = 1; i < o.length; i++) { let [ax, ay] = o[i - 1]; const [bx, by] = o[i]; let l = Math.hypot(bx - ax, by - ay); while (l >= missing) { const t = missing / l; ax += (bx - ax) * t; ay += (by - ay) * t; l -= missing; s += step; missing = step; r.push({ x: ax, y: ay, s }); } missing -= l; }
  return r.map((v, i) => { const a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { ...v, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l }; });
}

let latest: { key: string; plan: Plan } | null = null;
export function plan(x: SceneContext<WeddingFacts>): Plan {
  const { W, H, full, facts } = x, sections = sectionsOf(facts), n = facts.figures.length, key = [W, H, full, JSON.stringify(facts)].join(); if (latest?.key === key) return latest.plan;
  const wide = isWide(x), L = full - 1, u = wide ? Math.min(31, H * 0.036) : Math.min(24, W * 0.0615), m = wide ? Math.min(W * 0.4, 500) : W / 2, X = (f: number) => W / 2 + (f - 0.5) * 2 * m;
  let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const F = dateLayout(x), N = niche(x), Q = crossing(x);
  /** Down the sides: how far in each branch goes at each height. */
  const sides = (...f: Array<[number, number]>) => [-1, 1].map((l) => f.map(([y, a]) => [X(0.5 + l * (0.5 - a)), H * (y + (l > 0 ? 0.018 : 0))])) as [P[], P[]];
  const G = sections.includes("gallery") ? galleryLayout(x) : null, outward = wide && G ? Math.max(0, Math.min(W / 2 - 34, G.usable / 2 + 70) - m) / (2 * m) : 0;
  /* The way of the left branch and of the right one in each section. */
  const path: Record<SectionId, [P[], P[]]> = {
    message: sides([0.08, 0.05], [0.3, 0.035], [0.52, 0.02], [0.74, 0.012], [0.93, 0.045]),
    story: sides([0.09, 0.045], [0.28, 0.02], [0.48, 0.008], [0.7, 0.02], [0.92, 0.045]),
    gallery: sides([0.09, 0.04 - outward], [0.3, 0.025 - outward], [0.52, 0.045 - outward], [0.74, 0.025 - outward], [0.93, 0.045 - outward * 0.6]),
    reception: sides([0.05, 0.04], [0.3, 0.04], [0.52, 0.015], [0.72, 0.02], [0.93, 0.045]),
    dress: sides([0.09, 0.05], [0.3, 0.035], [0.52, 0.02], [0.74, 0.008], [0.93, 0.045]),
    gifts: sides([0.09, 0.05], [0.28, 0.05], [0.5, 0.03], [0.72, 0.008], [0.93, 0.045]),
    note: sides([0.09, 0.05], [0.28, 0.05], [0.5, 0.012], [0.74, 0.012], [0.93, 0.05]),
    cover: [[[wide ? -10 : -8, -14], [X(wide ? 0.055 : 0.045), H * 0.1], [X(wide ? 0.03 : 0.012), H * 0.3], [X(wide ? 0.045 : 0.008), H * 0.52], [X(wide ? 0.07 : 0.05), H * 0.69], [X(0.17), H * 0.86]], [[W + 10, H * 0.2], [X(wide ? 0.965 : 0.985), H * 0.33], [X(wide ? 0.965 : 0.99), H * 0.52], [X(wide ? 0.94 : 0.955), H * 0.68], [X(0.86), H * 0.83], [X(0.87), H * 0.97]]],
    figures: [[[X(0.06), H * 0.08], [X(0.035), H * 0.3], [X(0.06), H * 0.5], [X(0.05), H * 0.72], [X(0.03), H * 0.92]], [[X(0.94), H * 0.1], [X(0.97), H * 0.3], [X(0.945), H * 0.52], [X(0.965), H * 0.74], [X(0.95), H * 0.93]]],
    date: [-1, 1].map((l) => { const a = (g: number, k = 1): P => [W / 2 + l * Math.sin((g * Math.PI) / 180) * F.r * k, F.cy + (l > 0 ? 8 : 0) - Math.cos((g * Math.PI) / 180) * F.r * k]; return [[X(0.5 + l * 0.43), Math.max(-20, F.cy - F.r * 1.32)], a(38, 1.1), a(66, 1.05), a(96), a(122, 1.04), [X(0.5 + l * (wide ? 0.33 : 0.455)), F.cy + F.r * (wide ? 1.35 : 1.16)], [X(0.5 + l * (wide ? 0.4 : 0.49)), F.countdown + 30]] as P[]; }) as [P[], P[]],
    ceremony: [-1, 1].map((l) => [[X(0.5 + l * 0.44), H * 0.04], [W / 2 + l * (N.r + (wide ? 60 : 24)), N.cy - N.r * 0.35], [W / 2 + l * (N.r + (wide ? 46 : 25)), N.cy + (N.foot - N.cy) * 0.45], [W / 2 + l * (N.r + (wide ? 60 : 22)), N.foot - 20]] as P[]) as [P[], P[]],
    rsvp: [
      [[X(0.03), H * 0.12], [X(0.01), H * 0.32], [X(0.05), H * 0.52], [X(0.17), Q.y - H * 0.075], [X(0.31), Q.y + H * 0.02], [X(0.455), Q.y + H * 0.004], [X(0.57), Q.y - H * 0.05], [X(0.7), Q.y - H * 0.085], [X(0.8), Q.y - H * 0.055]],
      [[X(0.97), H * 0.12], [X(0.99), H * 0.32], [X(0.95), H * 0.53], [X(0.84), Q.y - H * 0.065], [X(0.7), Q.y + H * 0.028], [X(0.555), Q.y + H * 0.012], [X(0.44), Q.y - H * 0.04], [X(0.31), Q.y - H * 0.078], [X(0.21), Q.y - H * 0.05]],
    ],
  };
  const stalks: Stalk[] = [], sprouts: Sprout[] = [], steps: number[][] = [[], []];
  /** Gives a path its stem, leaves and buds. */
  const leafy = (route: P[], which: 0 | 1, s0: number, thick: number, small = 1, skip = 0) => {
    const c = curve(route), end = c.at(-1)!.s, r = 0.085 * u * thick, wave = (s: number) => Math.sin(s / (u * 3.1) + which * 2) * u * 0.1;
    const points = c.map(({ x: px, y: py, dx, dy, s }) => ({ x: px - dy * wave(s), y: py + dx * wave(s), nx: -dy, ny: dx, r: r * (1 - 0.55 * (s / end) ** 3) * (thick < 1 ? 1 : 0.8 + 0.2 * Math.sin(s / 70)), s: s + s0 })); stalks.push({ points, s0 });
    const every = u * (which ? 0.92 : 1.28) * (small < 1 ? 0.92 : 1); let side = random() > 0.5 ? 1 : -1, k = 0;
    for (let s = every * (0.7 + skip); s < end - u * 0.3; s += every * (0.85 + random() * 0.3)) {
      const i = Math.min(c.length - 1, Math.round(s / 5)), q = c[i], g = Math.atan2(q.dy, q.dx), tip = 1 - 0.35 * part(s / end, 0.75, 1); side = -side; k++;
      sprouts.push({ n: which ? `hb${Math.floor(random() * 3)}` : `ha${Math.floor(random() * 4)}`, x: points[i].x, y: points[i].y, u: u * small * tip * (0.84 + random() * 0.24), turn: g + side * (0.62 + random() * 0.38), mirrored: side > 0, base: 0.4 + random() * 1.6, s: s + s0, long: u * 5 });
      if (k % (which ? 5 : 4) === 2) { const a = g - side * (0.75 + random() * 0.4), d = u * 0.55; sprouts.push({ n: which ? "bb" : "ba", x: points[i].x + Math.cos(a) * d * 0.2, y: points[i].y + Math.sin(a) * d * 0.2, u: u * small * (0.9 + random() * 0.2), turn: a, mirrored: false, base: 2 + random(), s: s + s0, long: u * 5, flower: which ? "b" : "a" }); }
    }
    sprouts.push({ n: which ? "hb1" : "ha1", x: points.at(-1)!.x, y: points.at(-1)!.y, u: u * small * 0.72, turn: Math.atan2(c.at(-1)!.dy, c.at(-1)!.dx), mirrored: false, base: 0.5, s: end + s0 - 1, long: u * 4 }); return { c, points, end };
  };
  const flower = (which: 0 | 1, px: number, py: number, k: number, s: number, opened = false, base = 5, last = false) => sprouts.push({ n: which ? "fb5" : "fa5", x: px, y: py, u: u * k, turn: random() * 6.28, mirrored: false, base, s, long: u * 6, flower: which ? "b" : "a", opened, last });
  const startOf = (id: SectionId) => sections.indexOf(id) * L;
  for (const which of [0, 1] as const) {
    const route: P[] = []; for (const id of sections) for (const [px, py] of path[id][which]) route.push([px, py + startOf(id)]);
    const { c, points } = leafy(route, which, 0, 1);
    for (let i = 0; i <= sections.length; i++) steps[which].push(c.find((q) => q.y >= i * L)?.s ?? c.at(-1)!.s);
    const near = (py: number, after = 0) => { let j = 0, d = 1e9; points.forEach((q, i) => { const e = Math.abs(q.y - py); if (q.s >= after && e < d) { d = e; j = i; } }); return points[j]; }, l = which ? 1 : -1;
    /** A twig that leaves the stem towards the middle. */
    const twig = (id: SectionId, fy: number, until: P[], small = 0.8) => { const q = near(startOf(id) + fy); leafy([[q.x, q.y], ...until.map(([a, b]): P => [a, b + startOf(id)])], which, q.s, 0.72, small, 0.3); };
    if (which) { twig("cover", H * 0.75, [[X(0.78), H * 0.775], [X(0.63), H * 0.835]]); const q = near(startOf("cover") + H * 0.8); flower(1, q.x - u * 0.2, q.y, 1.15, q.s, true); } else { const q0 = near(20); leafy([[q0.x, q0.y], [X(wide ? 0.14 : 0.19), H * 0.045], [X(wide ? 0.24 : 0.36), H * 0.095]], 0, q0.s, 0.72, 0.85, 0.3); const q = near(H * 0.79); flower(0, q.x + u * 0.1, q.y, 1.2, q.s, true); twig("cover", H * 0.84, [[X(0.3), H * 0.9], [X(0.44), H * 0.9]], 0.85); }
    if (sections.includes("figures")) figuresLayout(x, n).forEach((f) => { if (f.side !== l) return; const y = f.foot + u * 0.32, outside = f.x + l * f.t * 0.5, inside = f.x - l * f.t * 0.56; twig("figures", y - u * 1.6, [[outside, y - u * 0.1], [f.x, y + u * 0.25], [inside, y - u * 0.05]], 0.66); });
    const has = (id: SectionId) => sections.includes(id), born = (id: SectionId, y: number) => near(startOf(id) + y).s;
    if (has("message")) { const M = messageLayout(x), g = (a: number, k: number): P => [M.cx + l * Math.sin((a * Math.PI) / 180) * (M.rx + k), M.cy - Math.cos((a * Math.PI) / 180) * (M.ry + k)]; twig("message", M.cy + M.ry * 0.2, [g(112, 26), g(136, 25), g(158, 24), g(169, 24)], 0.82); const q = g(174, 27); flower(which, q[0] + l * u * 0.5, q[1] + startOf("message"), 1.15, born("message", M.cy + M.ry * 0.2) + W * 0.35, true); }
    if (has("dress")) { const { fig } = dressLayout(x), y = fig.y - fig.h * 0.965, hook = fig.x + l * fig.w * 0.262; twig("dress", Math.max(8, y - u * 0.5), [[hook + l * fig.w * 0.2, y - u * 0.05], [hook, y + u * 0.1], [fig.x + l * u * 1.5, y - u * 0.35]], 0.72); }
    if (has("gifts")) { const { fig } = giftsLayout(x), y = fig.y + u * 1.15; twig("gifts", fig.y - fig.h * 0.35, [[fig.x + l * (fig.w * 0.5 + u * 0.7), fig.y - fig.h * 0.02], [fig.x + l * fig.w * 0.36, y], [fig.x + l * u * 1.7, y + u * 0.3]], 0.85); flower(which, fig.x + l * u * 0.75, y + u * (which ? 0.1 : 0.45) + startOf("gifts"), 1.2, born("gifts", fig.y - fig.h * 0.35) + W * 0.42, true); }
    if (has("note")) { const { plaque: q } = noteLayout(x), y = q.y - u * 0.35; twig("note", y - u * 2.4, [[q.x + (which ? q.w - u : u), y - u * 0.25], [q.x + q.w / 2 + l * u * 2.6, y + u * 0.1]], 0.78); twig("note", q.y + q.h - u * 1.5, [[q.x + (which ? q.w - u * 0.6 : u * 0.6), q.y + q.h + u * 0.7], [q.x + q.w / 2 + l * u * 3.4, q.y + q.h + u * 0.85]], 0.78); }
    if (has("reception")) { const { tips } = receptionLayout(x), q = which ? tips.at(-1)! : tips[0]; flower(which, near(startOf("reception") + q.y).x, q.y + startOf("reception"), 1.2, born("reception", q.y), true); twig("reception", H * 0.8, [[X(0.5 + l * 0.36), H * 0.93], [X(0.5 + l * 0.22), H * 0.965]], 0.8); }
    if (has("story")) { twig("story", H * 0.02, [[X(0.5 + l * 0.33), H * 0.052], [X(0.5 + l * 0.17), H * 0.04]], 0.78); flower(which, near(startOf("story") + H * (which ? 0.62 : 0.4)).x, startOf("story") + H * (which ? 0.62 : 0.4), 1.1, born("story", H * (which ? 0.62 : 0.4)), true); }
    if (G && !wide) { const a = G.frames[0], b = G.frames.at(-1)!; if (which) twig("gallery", a.y + a.h * 0.86, [[X(0.86), a.y + a.h + 6], [X(0.7), a.y + a.h + 16]], 0.72); else twig("gallery", b.y + b.h * 0.92, [[X(0.13), b.y + b.h + 14], [X(0.3), b.y + b.h + 20]], 0.72); }
    if (has("ceremony")) { const g = (a: number, k: number): P => [N.cx + l * Math.sin(a) * (N.r + k), N.cy - Math.cos(a) * (N.r + k)]; twig("ceremony", N.cy - N.r * 0.45, [g(0.8, 20), g(0.45, 18), g(0.16, 17)], 0.8); const q = g(0.55, 18); flower(which, q[0], q[1] + startOf("ceremony"), 1.1, near(startOf("ceremony") + N.cy - N.r * 0.45).s + N.r * 0.6, true); }
    { const g = (a: number, k: number): P => [W / 2 + l * Math.sin((a * Math.PI) / 180) * F.r * k, F.cy + (l > 0 ? 8 : 0) - Math.cos((a * Math.PI) / 180) * F.r * k]; twig("date", g(124, 1)[1], [g(140, 1), g(154, 1), g(167, 1.02)], 0.82); }
    if (wide) for (const [id, a, b] of [["message", 0.3, 0.66], ["story", 0.36, 0.7], ["reception", 0.42, 0.7], ["dress", 0.42, 0.68], ["gifts", 0.24, 0.66], ["note", 0.3, 0.62]] as Array<[SectionId, number, number]>) if (has(id)) { const y = H * (which ? a : b); twig(id, y - H * 0.06, [[X(0.5 + l * 0.57), y], [X(0.5 + l * 0.7), y - H * 0.03]], 0.95); }
    if (wide) { twig("date", F.cy - F.r * 0.9, [[X(0.5 + l * 0.52), F.cy - F.r * 0.55], [X(0.5 + l * 0.68), F.cy - F.r * 0.7]], 0.9); twig("cover", H * 0.5, [[X(0.5 + l * 0.56), H * 0.6], [X(0.5 + l * 0.62), H * 0.76]], 0.95); if (sections.includes("ceremony")) twig("ceremony", N.cy + 60, [[N.cx + l * (N.r + 150), N.cy + 110], [N.cx + l * (N.r + 260), N.cy + 70]], 0.95); }
    twig("rsvp", Q.y - H * 0.07, [[X(0.5 + l * 0.27), Q.y + H * 0.055], [X(0.5 + l * 0.2), Q.y + H * 0.13]], 0.85);
    // The flowers of the ending grow where the two cross.
    const y = startOf("rsvp") + Q.y, end = steps[which].at(-1)!;
    for (const [dx, dy, k] of which ? [[1.6, -0.3, 1.7], [-4.0, -2.7, 1.1], [5.0, 0.9, 1.1]] : [[-1.35, 0.35, 1.85], [3.9, -3.1, 1.05], [-5.0, 0.6, 1.15]]) flower(which, Q.x + dx * u, y + dy * u, k, end, false, 6 + k * 3, true);
  }
  latest = { key, plan: { L, stalks, sprouts, steps, crossing: { x: Q.x, y: startOf("rsvp") + Q.y }, u } }; return latest.plan;
}

/**
 * What is seen in section `index` when the branches have come down `reached` sections.
 * `join` takes the tips to cross and `bloom` opens the buds, from the crossing outwards.
 */
export function grow(p: Plan, index: number, tall: number, reached: number, join: number, bloom: number, slack = 150): { stems: Stem[][]; pieces: Piece[] } {
  const y0 = index * p.L, inside = (y: number) => y > y0 - slack && y < y0 + tall + slack, i = Math.min(p.steps[0].length - 2, Math.floor(reached)), limit = p.steps[0].length - 2;
  const front = [0, 1].map((c) => { const a = p.steps[c], last = p.stalks.filter((v) => v.s0 === 0)[c].points.at(-1)!.s, crosses = crossesAt(p, c); const s = reached >= limit ? a[limit] + (crosses - a[limit]) * Math.min(1, (reached - limit) / 0.9) : a[i] + (a[i + 1] - a[i]) * (reached - i); return s + (last + p.u * 5 - s) * (reached >= limit + 0.9 ? join : 0); });
  const stems: Stem[][] = [], pieces: Piece[] = []; 
  for (const v of p.stalks) { const lim = front[sideOf(p, v)]; let t: Stem[] = []; for (const q of v.points) { if (q.s < lim && inside(q.y)) t.push({ x: q.x, y: q.y - y0, nx: q.nx, ny: q.ny, r: q.r * Math.min(1, 0.25 + (lim - q.s) / (p.u * 4)) }); else if (t.length) { stems.push(t); t = []; } } if (t.length > 1) stems.push(t); }
  for (const b of p.sprouts) {
    if (!inside(b.y)) continue; const c = b.n[1] === "b" ? 1 : 0, final = b.last, d = Math.hypot(b.x - p.crossing.x, b.y - p.crossing.y), opens = part(bloom * 1.9 - Math.min(0.9, d / (p.u * 26)), 0, 1);
    const before = b.s < crossesAt(p, c) ? p.u * 5 * part(reached, limit + 0.5, limit + 0.9) : 0, born = final ? part(opens, 0, 0.35) : part((front[c] + before - b.s) / b.long, 0, 1); if (born <= 0.02 || (!final && b.s > front[c])) continue; const q = { ...b, y: b.y - y0, growth: born };
    if (b.flower && !final && !b.opened) { if (opens > 0.05) { Object.assign(q, { n: `f${b.flower}${Math.min(5, Math.floor(opens * 5.99))}`, growth: 0.55 + 0.45 * opens, base: 4, x: b.x + Math.cos(b.turn) * p.u * 0.5, y: q.y + Math.sin(b.turn) * p.u * 0.5 }); } }
    else if (b.flower) q.n = `f${b.flower}${b.opened ? Math.min(5, Math.floor(born * 5.99)) : Math.min(5, Math.floor(opens * 5.99))}`;
    pieces.push(q);
  }
  return { stems, pieces };
}
const owners = new WeakMap<Stalk, number>();
/** Which of the two branches a stalk is part of. */
function sideOf(p: Plan, v: Stalk) { if (!owners.has(v)) { let c = -1; for (const q of p.stalks) { if (q.s0 === 0) c++; owners.set(q, c); } } return owners.get(v)!; }
const crossings = new WeakMap<Plan, number[]>();
/** How far each branch goes without touching the other. */
function crossesAt(p: Plan, c: number) { let r = crossings.get(p); if (!r) { r = [0, 1].map((k) => { const q = p.stalks.filter((v) => v.s0 === 0)[k].points; return (q.find((a) => a.y > p.crossing.y - p.u * 6 && (k ? a.x < p.crossing.x + p.u * 1.5 : a.x > p.crossing.x - p.u * 1.5)) ?? q.at(-1)!).s; }); crossings.set(p, r); } return r[c]; }
