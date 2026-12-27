import { capitalize, type Facts } from "../facts";
import { stackText, type StackItem, type TextMap } from "./fitText";
import { bend, button, dashes, lazy, mirror, patch, piece, place, placeCentered, polygon, rounded, scaled, type Piece } from "./pieces";
import { ease, frame, lighter, lightGround, redThread, SANS, SERIF, type SceneBuilder, type StitchGroup } from "./scene";
import { along, C, clamp, curve, daisy, drawCloth, drawFolds, drawStitch, flower, knots, leaf, lerp, mix, random, rose, stem, TAU, type FlowerOptions, type Point, type Stitch } from "./thread";

/* The sections an order may or may not have. They draw the answers with the same stitches: none uses art made for one client. */
const cream = "#fff0c9";
const linkItem = (text: string, v: boolean, u: number): StackItem => ({ k: "link", t: text, box: [(v ? 176 : 214) * u, (v ? 52 : 60) * u], s: (v ? 18.5 : 22) * u, f: SANS, c: C.white, bg: C.deepBlue, before: 16 * u });

/** A cloth chapel whose bell rings with the scroll. */
export const ceremony: SceneBuilder = (W, h, o) => {
  const { v, u, tx, ty, width } = frame(W, h), { copy, enter, full } = o, T: TextMap = {}, G: StitchGroup[] = [], exit = v ? 0.9 : 0.34;
  const end = stackText(T, tx, ty, width, [
    { k: "title", t: copy.title, s: (v ? 38 : 62) * u, f: SERIF, c: C.deepBlue, leading: 1.15 }, { k: "when", t: copy.when, s: (v ? 21 : 28) * u, f: SERIF, c: C.wine, leading: 1.28, before: 8 * u, height: 84 * u, min: 0.7 },
    { k: "address", t: copy.address, s: (v ? 18.5 : 22) * u, f: SANS, c: C.blue, leading: 1.35, before: 5 * u, height: 74 * u, min: 0.7 }, linkItem(copy.link, v, u),
  ]);
  const top = v ? end + 22 * u : h * 0.09, bottom = v ? h * 0.945 : h * 0.9, k = Math.min((bottom - top) / 236, (v ? W * 0.88 : W * 0.42) / 220), x = v ? W * 0.5 : W * 0.72;
  const ground = v ? Math.min(bottom, top + 236 * k + (bottom - top - 236 * k) * 0.5) : bottom, y = ground - 232 * k, floor = ground + 5 * u, P = (a: number, b: number): Point => [x + a * k, y + b * k];
  const arch = (a: number, b: number) => scaled(mirror([...bend([0, 0], [a * 0.55, a * 0.13], [a * 0.9, a * 0.5], [a, a]), [a, b], [0, b]], a), k);
  const pieces = lazy(() => ({
    wall: patch(scaled(mirror([...bend([0, 0], [15, 3], [25, 17], [27, 38]), ...bend([27, 40], [38, 45], [47, 60], [50, 82]), ...bend([50, 84], [70, 88], [88, 100], [93, 118]), [93, 232], [0, 232]], 93), k), C.cloth, C.red, { w: 1.9, d: 4 }),
    opening: patch(arch(13, 40), C.deepBlue, C.sky, { w: 1.2, d: 2.4, shadow: 0.2 }),
    door: patch(arch(24, 84), C.blue, C.sky, { w: 1.5, shadow: 0.3, extra: [...dashes([[24 * k, 12 * k], [24 * k, 82 * k]], C.sky, 1.4), ...[19, 29].flatMap((a) => knots(a * k, 48 * k, 1, 0, C.gold, random(1), 2.6 * k))] }),
    pane: patch(arch(11, 40), "#f2b23e", C.honey, { w: 1.2, d: 2.4, shadow: 0.2, extra: [...dashes([[11 * k, 4 * k], [11 * k, 38 * k]], C.wine, 1.2), ...dashes([[2 * k, 20 * k], [20 * k, 20 * k]], C.wine, 1.2)] }),
    bell: patch(scaled(mirror([...bend([0, 0], [4, 1.5], [6, 8], [7, 14], [11, 20]), [0, 20]], 11), k), "#eab04a", C.honey, { w: 1.2, d: 2, shadow: 0.4 }),
  }));
  const F = (a: number, b: number, R: number, options: FlowerOptions) => flower(...P(a, b), R * k, { w: 1.5 * k, ...options }), cypress = (a: number, size: number) => leaf(...P(a, 236), -Math.PI / 2, size * k, size * 0.17 * k, { w: 1.7 * k });
  G.push({ a: 0.22, b: 0.55, p: [...cypress(-103, 96), ...cypress(104, 78)] }, { a: 0.3, b: 0.5, p: F(0, 116, 15, { s: 5, w: 1.3 * k }) });
  G.push({ a: 0.5, b: 0.9, p: [
    ...F(-74, 224, 21, { c0: C.red, c1: C.blush, s: 3 }), ...daisy(...P(-48, 230), 11 * k), ...rose(...P(-96, 234), 11 * k, { c0: C.gold, c1: cream, w: 2.4 * k }),
    ...F(70, 226, 19, { c0: C.blue, c1: C.sky, s: 8 }), ...rose(...P(93, 230), 13 * k, { w: 2.5 * k }), ...daisy(...P(46, 232), 10 * k, { color: "#ffd97e", cc: C.honey }),
  ] });
  G.push({ a: 0, b: 0.3, needle: true, p: redThread(v
    ? [[W * enter, 0], [W * 0.75, h * 0.022], [W * 0.945, h * 0.07], [W * 0.965, h * 0.3], [W * 0.96, y + 60 * k], [W * 0.97, floor - 20 * u], [x + 112 * k, floor], [x - 112 * k, floor]]
    : [[W * enter, 0], [W * 0.45, h * 0.07], [W * 0.485, h * 0.5], [x - 122 * k, floor - 20], [x - 100 * k, floor], [x + 100 * k, floor]]) });
  G.push({ a: 0.85, b: 1, p: redThread(v ? [[x - 112 * k, floor], [W * 0.06, floor + 12 * u], [W * 0.3, h * 0.985], [W * 0.75, h * 0.975], [W * exit, full]] : [[x - 100 * k, floor], [W * 0.45, h * 0.95], [W * exit, full]]) });
  return {
    ground: lightGround(o), G, T, exit, front: true,
    moving: (c, p, max) => {
      const { wall, opening, door, pane, bell } = pieces(), swing = p * 26;
      c.save(); c.globalAlpha = clamp(max / 0.1); c.translate(0, (1 - ease(max / 0.22)) * 60 * u);
      place(c, wall, ...P(-93, 0)); place(c, opening, ...P(-13, 24)); place(c, door, ...P(-24, 148)); place(c, pane, ...P(-70, 142)); place(c, pane, ...P(48, 142));
      c.translate(...P(0, 29)); c.rotate(Math.sin(swing) * 0.5 * clamp((p - 0.2) / 0.1) * (1 - clamp((p - 0.75) / 0.25) * 0.85));
      c.fillStyle = C.honey; c.beginPath(); c.arc(Math.sin(swing - 0.9) * 3 * k, 22 * k, 2.6 * k, 0, TAU); c.fill(); place(c, bell, -11 * k, 0); c.restore();
    },
  };
};

/** The thread is the road. */
export const transport: SceneBuilder = (W, h, o) => {
  const { v, u, tx, ty, width } = frame(W, h), { copy, enter, full } = o, T: TextMap = {}, G: StitchGroup[] = [], exit = v ? 0.86 : 0.4, body = { s: (v ? 18.5 : 22) * u, f: SANS, c: C.blue, leading: 1.35, before: 6 * u, min: 0.7 };
  const end = stackText(T, tx, ty, width, [
    { k: "title", t: copy.title, s: (v ? 38 : 58) * u, f: SERIF, c: C.deepBlue, leading: 1.15, height: 90 * u }, { k: "when", t: copy.when, s: (v ? 20 : 27) * u, f: SERIF, c: C.wine, before: 8 * u, height: 110 * u, min: 0.7 },
    { k: "address", t: copy.address, ...body, height: 74 * u }, { k: "instructions", t: copy.instructions, ...body, height: h * 0.28 }, linkItem(copy.link, v, u),
  ]);
  const top = v ? end + 20 * u : h * 0.25, k = Math.min((v ? W * 0.68 : W * 0.3) / 200, Math.max(70 * u, h * 0.9 - top) / 128), road = v ? Math.min(h * 0.9, top + 128 * k + (h * 0.9 - top - 128 * k) * 0.55) : h * 0.7, stopX = v ? W * 0.865 : W * 0.925;
  const pieces = lazy(() => ({
    body: patch(scaled([...curve([[14, 0], [150, 0], [176, 4], [190, 26]], 10), ...curve([[190, 28], [198, 44], [200, 60], [200, 80]], 6), [196, 88], [6, 88], [0, 82], [0, 14], [4, 4]], k), C.blue, C.white, { w: 1.7, d: 4, extra: [
      ...dashes([[6 * k, 56 * k], [194 * k, 56 * k]], C.red, 3 * k), ...dashes([[6 * k, 62 * k], [194 * k, 62 * k]], C.gold, 2 * k), ...knots(193 * k, 72 * k, 1, 0, C.gold, random(1), 5 * k),
      ...[22, 60, 98, 136].flatMap((a, i) => (i % 2 ? daisy(a * k, 74 * k, 8 * k, { color: "#ffe7b0" }) : flower(a * k, 73 * k, 11 * k, { c0: C.red, c1: C.blush, s: i + 2, w: 1.3 * k }))),
    ] }),
    pane: patch(scaled([[3, 0], [27, 0], [30, 3], [30, 27], [27, 30], [3, 30], [0, 27], [0, 3]], k), "#dcebf6", C.red, { w: 1.2, d: 2.4, shadow: 0.25 }),
    wheel: button(17 * k, "#3a2a2e", C.gold),
  }));
  G.push({ a: 0, b: 0.4, needle: true, p: redThread(v ? [[W * enter, 0], [W * 0.955, h * 0.06], [W * 0.965, h * 0.4], [W * 0.96, road - 50 * u], [W * 0.9, road], [W * 0.5, road], [W * 0.04, road]] : [[W * enter, 0], [W * 0.46, h * 0.1], [W * 0.47, road - 60 * u], [W * 0.5, road], [W * 0.96, road]]) });
  G.push({ a: 0.8, b: 1, p: redThread(v ? [[W * 0.04, road], [W * 0.03, road + 24 * u], [W * 0.4, h * 0.965], [W * exit, full]] : [[W * 0.96, road], [W * 0.97, h * 0.82], [W * 0.7, h * 0.92], [W * exit, full]]) });
  G.push({ a: 0.2, b: 0.4, p: [...stem([[stopX, road], [stopX + 2, road - 50 * k], [stopX, road - 92 * k]], 3.4 * k, C.leaf), ...leaf(stopX, road - 30 * k, -0.6, 24 * k, 7 * k), ...leaf(stopX, road - 46 * k, -2.5, 24 * k, 7 * k)] });
  G.push({ a: 0.36, b: 0.6, p: flower(stopX, road - 100 * k, 25 * k, { c0: C.red, s: 5, w: 1.5 * k }) });
  const r = random(4);
  G.push({ a: 0.3, b: 0.7, p: Array.from({ length: 9 }, (_, i) => { const a = W * (v ? 0.08 : 0.52) + (W * (v ? 0.84 : 0.42) * i) / 8 + r() * 10; return [...leaf(a, road + 26 * u, -2 - r() * 0.3, 24 * u, 5.5 * u, { w: 1.4 }), ...leaf(a, road + 26 * u, -1.1 + r() * 0.3, 20 * u, 5 * u, { w: 1.3 })]; }).flat() });
  return {
    ground: lightGround(o), G, T, exit,
    moving: (c, p) => {
      const z = clamp((p - 0.3) / 0.5);
      if (z <= 0) return;
      const { body: bus, pane, wheel } = pieces(), a = 1 - Math.pow(1 - z, 2.2), from = v ? -240 * k : W * 0.47 - 200 * k, x = lerp(from, (v ? W * 0.43 : W * 0.71) - 100 * k, a), y = road - 98 * k + Math.sin(a * 46) * 1.6 * k * (1 - z);
      c.save();
      if (!v) { c.beginPath(); c.rect(W * 0.49, 0, W, h); c.clip(); }
      place(c, bus, x, y); [12, 47, 82, 117, 153].forEach((e) => place(c, pane, x + e * k, y + 13 * k));
      for (const e of [44, 156]) { c.save(); c.translate(x + e * k, road - 17 * k); c.rotate((x - from) / (17 * k)); place(c, wheel, -17 * k, -17 * k); c.restore(); }
      c.restore();
    },
  };
};

type Garment = { w: number; pegs: [number, number]; parts: Array<[Piece, number, number]>; buttons?: Point[] };
type GarmentName = "long" | "midi" | "short" | "suit" | "jacket" | "shirt";
const OUTFITS: Record<NonNullable<Facts["dress"]>["code"], { height: number; items: GarmentName[] }> = {
  formal: { height: 238, items: ["long", "suit"] }, semi_formal: { height: 208, items: ["midi", "jacket"] },
  smart_casual: { height: 200, items: ["short", "shirt"] }, unspecified: { height: 238, items: ["long", "shirt", "short"] },
};
/** The clothes that hang from the thread never use a reserved color. */
function sewGarment(name: GarmentName, k: number, reserved: Set<string>): Garment {
  const choose = (...options: Array<[string, string]>) => (options.find(([color]) => !reserved.has(color)) ?? options[options.length - 1])[1];
  const gown = choose(["rojo", "#c4203a"], ["rosa", "#ef86a6"], ["azul", "#2b6ca8"], ["dorado", "#dca53e"], ["", "#3f7a5a"]), suit = choose(["azul", "#17406f"], ["negro", "#2b2d38"], ["", "#6c7786"]), shirt = choose(["blanco", "#fbfcfd"], ["azul", "#bcd8ee"], ["", "#f3c9a0"]), dark = mix(gown, "#0b1020", 0.35);
  const at = (...points: Point[]) => scaled(points, k), line = (color: string, w: number, ...points: Point[]) => dashes(at(...points), color, w);
  const dressShape = (length: number, flare: number, sleeve = false) => scaled(mirror([
    [0, 25], ...curve([[0, 25], [9, 17], [13, 0]], 6), [19, 0], ...(sleeve ? [[33, 12], [30, 33], [21, 30]] as Point[] : curve([[19, 0], [21, 14], [20, 26]], 5)), ...curve([[19, 32], [16, 50], [14, 62], [17, 76]], 6),
    ...bend([17, 76], [lerp(17, flare, 0.3), lerp(76, length, 0.34)], [lerp(17, flare, 0.72), lerp(76, length, 0.7)], [flare, length - 6]), ...curve([[flare, length - 6], [flare * 0.6, length - 1], [flare * 0.3, length + 1], [0, length]], 6),
  ], Math.max(flare, 33)), k);
  const jacketShape = (length: number, sleeve: number) => scaled(mirror([[0, 5], [9, 0], [38, 9], ...curve([[38, 9], [47, 18], [49, 30]], 4), [51, sleeve], [38, sleeve + 2], [35, 40], [34, length], [0, length + 2]], 51), k);
  const trousers = scaled(mirror([[0, 0], [27, 0], [29, 112], [6, 112], [1.5, 24], [0, 24]], 29), k), seam = lighter(suit, 0.35);
  switch (name) {
    case "long": return { w: 104, pegs: [-16, 16], parts: [[patch(dressShape(238, 52), gown, lighter(gown), { extra: [
      ...line(C.gold, 2.4, [37, 62], [52, 65], [67, 62]), ...flower(63 * k, 63 * k, 9 * k, { c0: C.gold, c1: cream, w: 1.2, s: 3 }), ...line(dark, 1.4, [46, 80], [36, 150], [26, 226]), ...line(dark, 1.4, [58, 80], [68, 150], [78, 226]),
      ...at([30, 212], [74, 206], [52, 220]).flatMap(([x, y]) => daisy(x, y, 6 * k)),
    ] }), 0, 0]] };
    case "midi": return { w: 88, pegs: [-16, 16], parts: [[patch(dressShape(170, 44), gown, lighter(gown), { extra: [...line(C.gold, 2.2, [29, 62], [44, 65], [59, 62]), ...line(dark, 1.4, [36, 80], [28, 160]), ...line(dark, 1.4, [52, 80], [60, 160])] }), 0, 0]] };
    case "short": return { w: 92, pegs: [-22, 22], parts: [[patch(dressShape(148, 46, true), gown, lighter(gown), { extra: at([40, 84], [52, 68], [68, 104], [34, 108], [54, 126], [22, 130], [74, 132], [46, 48]).flatMap(([x, y], i) => daisy(x, y, 5.6 * k, { color: i % 2 ? "#ffe7b0" : C.white })) }), 0, 0]] };
    case "suit": return { w: 102, pegs: [-30, 30], buttons: [[51, 66], [51, 80]], parts: [
      [patch(trousers, suit, seam, { w: 1.4 }), 22, 98], [patch(jacketShape(114, 106), suit, seam, { w: 1.5 }), 0, 0], [patch(at([0, 0], [22, 0], [11, 50]), C.white, "#c6d3df", { w: 1, d: 2, shadow: 0.15 }), 40, 4],
      [patch(at([0, 0], [9, 5], [18, 0], [18, 13], [9, 8], [0, 13]), reserved.has("vino") ? suit : C.wine, C.pink, { w: 0.9, d: 1.6, shadow: 0.3 }), 42, 6],
    ] };
    case "jacket": return { w: 102, pegs: [-30, 30], buttons: [[51, 72]], parts: [
      [patch(trousers, lighter(suit, 0.55), suit, { w: 1.4 }), 22, 98], [patch(jacketShape(110, 104), suit, seam, { w: 1.5 }), 0, 0], [patch(at([0, 0], [24, 0], [12, 62]), shirt, "#9fb4c8", { w: 1, d: 2, shadow: 0.15 }), 39, 4],
    ] };
    case "shirt": return { w: 102, pegs: [-30, 30], buttons: [[55, 30], [55, 48], [55, 66], [55, 84]], parts: [
      [patch(trousers, "#c9a777", "#8a6a3c", { w: 1.4 }), 22, 88], [patch(jacketShape(98, 52), shirt, C.blue, { w: 1.4, extra: [...line(C.blue, 1.2, [51, 10], [51, 96]), ...line(C.blue, 1.4, [42, 4], [51, 18], [60, 4])] }), 0, 0],
    ] };
  }
}
export const dress: SceneBuilder = (W, h, o) => {
  const { v, u, tx, ty, width } = frame(W, h), { facts, copy, enter, full } = o, T: TextMap = {}, G: StitchGroup[] = [], exit = v ? 0.12 : 0.4, { height, items } = OUTFITS[facts.dress!.code], n = items.length;
  const end = stackText(T, tx, ty, width, [
    { k: "title", t: copy.title, s: (v ? 38 : 60) * u, f: SERIF, c: C.deepBlue, leading: 1.15, height: 92 * u }, { k: "text", t: copy.text, s: (v ? 18.5 : 24) * u, f: SANS, c: C.blue, leading: 1.38, before: 8 * u, height: (v ? 104 : 200) * u, min: 0.7 },
  ]);
  const top = v ? end + 34 * u : h * 0.13, room = v ? h * 0.95 - top - 14 * u : h * 0.74, [x0, x1] = v ? [W * 0.06, W * 0.94] : [W * 0.5, W * 0.95], k = Math.min(room / height, (x1 - x0) / (n * 108 + 6)), y0 = v ? top + Math.max(0, room - height * k) * 0.22 : top;
  const lineY = (x: number) => y0 + Math.sin(clamp((x - x0) / (x1 - x0)) * Math.PI) * 11 * u, line = Array.from({ length: 9 }, (_, i): Point => { const x = lerp(x1, x0, i / 8); return [x, lineY(x)]; });
  const garments = lazy(() => { const reserved = new Set(facts.colors?.spools.map((spool) => spool.name)); return items.map((name) => sewGarment(name, k, reserved)); });
  G.push({ a: 0, b: 0.42, needle: true, p: redThread([[W * enter, 0], ...(v ? [[W * 0.97, h * 0.05], [W * 0.985, y0 - 40 * u]] : [[W * 0.6, h * 0.05], [W * 0.9, h * 0.05]]) as Point[], ...line]) });
  G.push({ a: 0.8, b: 1, p: redThread(v ? [[x0, y0], [W * 0.025, y0 + 40 * u], [W * 0.03, h * 0.7], [W * 0.025, h * 0.93], [W * exit, full]] : [[x0, y0], [W * 0.485, h * 0.4], [W * 0.47, h * 0.8], [W * exit, full]]) });
  // the yard where the clothes hang: plants grow in whatever space is left below
  const free = full * 0.985 - (y0 + height * k + 20 * u), r = random(9), stems: Stitch[] = [], blooms: Stitch[] = [], plants = v ? 7 : 6;
  if (free > 46 * u) for (let i = 0; i < plants; i++) {
    const x = lerp(x0 + 32 * u, x1 - 24 * u, i / (plants - 1)) + (r() - 0.5) * 16 * u, y = full * 1.005, tall = Math.min(free * (0.42 + r() * 0.42), 190 * u), z = x + (r() - 0.5) * 26 * u, q = clamp(tall / (90 * u), 0.6, 1.25) * u, mid = (x + z) / 2;
    stems.push(...stem(curve([[x, y], [mid + 4 * u, y - tall * 0.5], [z, y - tall]]), 2.6 * q, C.leaf), ...leaf(mid + 3 * u, y - tall * 0.45, -0.7, 27 * q, 7 * q), ...leaf(mid + 3 * u, y - tall * 0.3, -2.4, 29 * q, 7.5 * q));
    const [c0, c1] = [[C.red, C.blush], [C.blue, C.sky], [C.gold, cream], [C.wine, C.pink]][i % 4];
    blooms.push(...(i % 3 === 1 ? daisy(z, y - tall, 17 * q, { color: i % 2 ? "#ffe7b0" : C.white }) : flower(z, y - tall, (19 + r() * 9) * q, { c0, c1, s: i + 3, turn: r(), w: 1.5 * q })));
  }
  G.push({ a: 0.3, b: 0.72, p: stems }, { a: 0.5, b: 0.95, p: blooms });
  return {
    ground: lightGround(o), G, T, exit,
    moving: (c, p) => garments().forEach((garment, i) => {
      const z = ease((p - 0.22 - i * 0.1) / 0.34);
      if (z <= 0) return;
      const x = lerp(W + 70 * k, x0 + ((x1 - x0) * (i + 0.5)) / n, z), hang = 3 * u;
      c.save();
      if (!v) { c.beginPath(); c.rect(W * 0.47, 0, W, h); c.clip(); }
      c.translate(x, lineY(x)); c.rotate(Math.sin(p * 17 + i * 1.7) * 0.055 * (1.25 - p) + (1 - z) * 0.28);
      for (const [part, a, b] of garment.parts) place(c, part, (a - garment.w / 2) * k, b * k + hang);
      garment.buttons?.forEach(([a, b]) => drawStitch(c, [(a - garment.w / 2) * k, b * k + hang, 1, 0, 2 * k, C.gold, "knot"]));
      for (const peg of garment.pegs) {
        const px = peg * k, wood = c.createLinearGradient(px - 3 * u, 0, px + 3 * u, 0);
        c.fillStyle = "rgba(20,10,30,.25)"; c.fillRect(px - 3 * u + 1.5, -8 * u + 2.5, 6 * u, 21 * u);
        wood.addColorStop(0, "#f0d3a0"); wood.addColorStop(1, "#b98548"); c.fillStyle = wood; c.beginPath(); c.roundRect(px - 3 * u, -8 * u, 6 * u, 21 * u, 1.5 * u); c.fill();
        c.fillStyle = "#7f8b98"; c.fillRect(px - 3.6 * u, 0, 7.2 * u, 2 * u);
      }
      c.restore();
    }),
  };
};

/** One spool for each reserved color. A color it cannot recognize is written instead. */
export const colors: SceneBuilder = (W, h, o) => {
  const { v, u, tx, ty, width } = frame(W, h), { facts, copy, enter, full } = o, { spools } = facts.colors!, T: TextMap = {}, G: StitchGroup[] = [], exit = v ? 0.5 : 0.6;
  const end = stackText(T, tx, ty, width, [
    { k: "title", t: copy.title, s: (v ? 38 : 60) * u, f: SERIF, c: C.deepBlue, leading: 1.15, height: 92 * u }, { k: "text", t: copy.text, s: (v ? 18.5 : 24) * u, f: SANS, c: C.blue, leading: 1.38, before: 8 * u },
    { k: "written", t: copy.written, s: (v ? 24 : 32) * u, f: SERIF, c: C.wine, before: 6 * u, height: 130 * u, min: 0.65 },
  ]);
  const n = spools.length || 2, top = v ? end + 26 * u : h * 0.12, bottom = v ? h * 0.93 : h * 0.9, [x0, x1] = v ? [W * 0.07, W * 0.93] : [W * 0.5, W * 0.95];
  // fewer columns only when the spools grow with them
  const { columns, rows, cw, ch, sw } = [5, 4, 3, 2, 1].slice(v ? 2 : 0).filter((count) => count <= n).map((columns) => {
    const rows = Math.ceil(n / columns), cw = (x1 - x0) / columns, ch = Math.min((bottom - top) / rows, cw * 1.9);
    return { columns, rows, cw, ch, sw: Math.min(cw * 0.7, (ch - 34 * u) / 1.42, 176 * u) };
  }).reduce((best, option) => (option.sw > best.sw * 1.15 ? option : best)), sh = sw * 1.3;
  const spots = Array.from({ length: n }, (_, i): Point => {
    const row = Math.floor(i / columns), inRow = row === rows - 1 ? n - row * columns : columns;
    return [(x0 + x1) / 2 + ((i % columns) - (inRow - 1) / 2) * cw, top + (bottom - top - ch * rows) * 0.4 + ch * row + (ch - 30 * u) / 2];
  });
  spools.forEach(({ hex }, i) => {
    const [x, y] = spots[i], r = random(i * 13 + 3), a = 0.12 + (0.5 * i) / n, wound: Stitch[] = [], turns = Math.round((sh * 0.7) / (2.5 * u));
    for (let j = 0; j < turns; j++) {
      const t = j / (turns - 1), e = sw * (0.36 + 0.05 * Math.sin(t * Math.PI)), Y = y - sh * 0.35 + t * sh * 0.7;
      for (const [A, B] of [[-1, -0.32 + r() * 0.2], [-0.3, 0.4 + r() * 0.2], [0.42, 1]]) wound.push([x + A * e, Y + A * 1.6 * u, x + B * e, Y + B * 1.6 * u, 2.9 * u, r() > 0.7 ? lighter(hex, 0.12) : hex]);
    }
    G.push({ a, b: a + 0.34, needle: true, p: wound });
    G.push({ a: a + 0.34, b: Math.min(1, a + 0.44), p: along(curve([[x + sw * 0.36, y + sh * 0.22], [x + sw * 0.56, y + sh * 0.3], [x + sw * 0.46, y + sh * 0.52], [x + sw * 0.66, y + sh * 0.6]]), { length: 6 * u, gap: 0, w: 2.2 * u, color: hex }) });
    T[`spool${i}`] = { x, y: y + sh * 0.5 + 9 * u, s: (v ? 18 : 22) * u, f: SERIF, c: C.deepBlue, align: "center", lines: [capitalize(spools[i].name)] };
  });
  const side = enter < 0.5 ? (a: number) => W * a : (a: number) => W * (1 - a);
  G.push({ a: 0, b: 1, p: redThread(v ? [[W * enter, 0], [side(0.03), h * 0.06], [side(0.025), h * 0.5], [side(0.03), h * 0.93], [side(0.3), h * 0.975], [W * exit, full]] : [[W * enter, 0], [W * 0.46, h * 0.1], [W * 0.47, h * 0.6], [W * 0.5, h * 0.93], [W * exit, full]]) });
  return {
    ground: lightGround(o), G, T, exit,
    before: (c) => spots.forEach(([x, y]) => {
      const wood = (half: number, a: string, b: string, d: string) => { const g = c.createLinearGradient(x - half, 0, x + half, 0); g.addColorStop(0, a); g.addColorStop(0.37, b); g.addColorStop(1, d); return g; };
      c.fillStyle = wood(sw * 0.25, "#a56c36", "#ecc993", "#9a6330"); c.fillRect(x - sw * 0.24, y - sh * 0.42, sw * 0.48, sh * 0.84);
      for (const Y of [y - sh * 0.43, y + sh * 0.43]) {
        c.save(); c.shadowColor = "rgba(20,10,30,.4)"; c.shadowBlur = 12; c.shadowOffsetY = 7; c.fillStyle = wood(sw * 0.5, "#b67f45", "#f1d2a0", "#a56c36"); c.beginPath(); c.roundRect(x - sw * 0.5, Y - sh * 0.06, sw, sh * 0.12, sh * 0.05); c.fill(); c.restore();
        c.strokeStyle = "rgba(110,62,22,.4)"; c.lineWidth = 1;
        for (const e of [-0.02, 0.02]) { c.beginPath(); c.moveTo(x - sw * 0.46, Y + sh * e); c.lineTo(x + sw * 0.46, Y + sh * e); c.stroke(); }
      }
    }),
  };
};

/** Envelopes that rain into an envelope, or parcels into a box with a ribbon. */
export const gifts: SceneBuilder = (W, h, { facts, copy, enter, full }) => {
  const { v, u, tx, tall } = frame(W, h), box = !facts.gifts!.envelopes, T: TextMap = {}, G: StitchGroup[] = [], exit = 0.5, rain = { length: 11, gap: 6, w: 2.8, color: C.blush };
  const ew = (v ? W * 0.8 : h * 0.62) * (box ? 0.86 : 1), eh = ew * (box ? 0.78 : 0.66), ex = (v ? W * 0.5 : W * 0.73) - ew / 2, cx = ex + ew / 2, z = ew / 290, m = 14 * z;
  const end = stackText(T, tx, v ? h * 0.07 : h * 0.26, v ? W * 0.8 : W * 0.38, [
    { k: "title", t: copy.title, s: (v ? 41 : 70) * u, f: SERIF, c: C.white, leading: 1.08 }, { k: "text", t: copy.text, s: (v ? 18 : 24) * u, f: SANS, c: "#ffdfe4", leading: 1.4, before: 14 * u, height: v ? h * 0.33 : h * 0.4, min: 0.7 },
  ]);
  const ey = v ? Math.min(h * 0.955 - eh, Math.max(h * ((box ? 0.62 : 0.66) - 0.07 * tall), end + (box ? eh * 0.5 : 40 * u))) : h * (box ? 0.44 : 0.5);
  G.push({ a: 0, b: 0.22, p: along(curve(v ? [[W * enter, 0], [W * 0.92, h * 0.04], [W * 0.955, h * 0.16], [W * 0.955, h * 0.5], [W * 0.95, ey + eh * 0.4], [ex + ew, ey + eh * 0.6]] : [[W * enter, 0], [W * 0.44, h * 0.06], [W * 0.5, h * 0.3], [ex, ey + eh * 0.5]]), rain) });
  G.push({ a: 0.9, b: 1, p: along(curve([[ex, ey + eh * 0.7], [ex - 22 * u, ey + eh * 0.95], [W * (v ? 0.2 : 0.52), h * 0.975], [W * exit, full]]), rain) });
  const border = (w: number, height: number, i: number, color: string, thread = 2.2) => dashes([[i, i], [w - i, i], [w - i, height - i], [i, height - i], [i, i]], color, thread);
  const smallEnvelope = (share: number, base: string, color: string) => { const w = ew * share, a = w * 0.66, i = w / 18; return piece(w, a, rounded(w, a, 3), base, [...border(w, a, i, color, 1.5), ...dashes([[i, i], [w / 2, a * 0.56], [w - i, i]], color, 1.5), ...flower(w / 2, a * 0.54, w * 0.12, { c0: color, c1: lighter(color), s: 2, w: 1.1 })]); };
  const parcel = (a: number, b: number, base: string, color: string) => {
    const w = ew * a, height = ew * b, tie = { length: 7, gap: 0, w: 2.6, color };
    return piece(w, height, rounded(w, height, 4), base, [...border(w, height, 4, mix(base, color, 0.5), 1.2), ...[-2.6, 0, 2.6].flatMap((j) => [...along([[w / 2 + j, 2], [w / 2 + j, height - 2]], tie), ...along([[2, height / 2 + j], [w - 2, height / 2 + j]], tie)]), ...rose(w / 2, height / 2, 9 * z, { c0: color, c1: lighter(color), w: 2.4 * z })]);
  };
  const strands = Math.round((26 * z) / 2.3);
  const ribbon = (x: number, bottom: number) => Array.from({ length: strands }, (_, j) => { const d = (j / (strands - 1) - 0.5) * 26 * z; return along([[x + d, 2], [x + d, bottom - 2]], { length: 9 + (j % 3), gap: 0, w: 2.5, color: j % 4 ? C.red : C.wine }); }).flat();
  const th = eh * 0.24, tw = ew * 1.08;
  const pieces = lazy(() => (box ? {
    back: piece(ew, eh * 0.5, rounded(ew, eh * 0.5, 4), "#7d9bb8", []),
    front: piece(ew, eh, rounded(ew, eh, 4), C.cloth, [
      ...border(ew, eh, m * 0.7, C.blue), ...ribbon(ew / 2, eh), ...flower(ew * 0.2, eh * 0.72, 25 * z, { c0: C.blue, c1: C.sky, s: 3, w: 1.5 * z }), ...leaf(ew * 0.27, eh * 0.84, 0.3, 32 * z, 8 * z), ...daisy(ew * 0.82, eh * 0.5, 15 * z, { color: "#ffd97e", cc: C.honey }),
      ...flower(ew * 0.78, eh * 0.8, 19 * z, { s: 8, w: 1.4 * z }), ...daisy(ew * 0.16, eh * 0.42, 11 * z, { color: C.sky }),
    ]),
    lid: piece(tw, th, rounded(tw, th, 4), C.white, [...border(tw, th, m * 0.6, C.blue), ...ribbon(tw / 2, th)]),
    falling: [parcel(0.3, 0.24, C.blush, C.wine), parcel(0.22, 0.3, "#cfe4f4", C.blue), parcel(0.34, 0.17, "#ffe3a1", C.red), parcel(0.23, 0.23, "#dcead0", C.leaf), parcel(0.27, 0.2, C.pink, C.wine)],
  } : {
    back: piece(ew, eh, rounded(ew, eh, 6), "#d9e3ea", []),
    front: piece(ew, eh, polygon([[0, 0], [ew / 2, eh * 0.52], [ew, 0], [ew, eh], [0, eh]]), C.cloth, [
      ...dashes([[m * 0.8, m * 1.5], [ew / 2, eh * 0.52 + m * 0.7], [ew - m * 0.8, m * 1.5], [ew - m * 0.8, eh - m * 0.8], [m * 0.8, eh - m * 0.8], [m * 0.8, m * 1.5]], C.red), ...dashes([[m, eh - m], [ew * 0.4, eh * 0.47]], C.sky, 1.8), ...dashes([[ew - m, eh - m], [ew * 0.6, eh * 0.47]], C.sky, 1.8),
      ...leaf(ew * 0.17, eh * 0.8, -0.9, 36 * z, 9 * z), ...flower(ew * 0.15, eh * 0.82, 23 * z, { c0: C.blue, c1: C.sky, s: 3, w: 1.4 }), ...daisy(ew * 0.86, eh * 0.83, 15 * z, { color: "#ffd97e", cc: C.honey }), ...knots(ew * 0.78, eh * 0.86, 6, 9, C.red, random(4), 2.2),
    ]),
    lid: piece(ew, eh * 0.62, (c) => { c.moveTo(0, 0); c.lineTo(ew, 0); c.lineTo(ew / 2 + 14, eh * 0.59); c.quadraticCurveTo(ew / 2, eh * 0.64, ew / 2 - 14, eh * 0.59); c.closePath(); }, C.white, dashes([[m * 1.7, m * 0.7], [ew - m * 1.7, m * 0.7], [ew / 2, eh * 0.62 - m * 0.9], [m * 1.7, m * 0.7]], C.red)),
    falling: [smallEnvelope(0.33, C.blush, C.wine), smallEnvelope(0.3, "#cfe4f4", C.blue), smallEnvelope(0.34, "#ffe3a1", C.red), smallEnvelope(0.29, "#ffffff", C.blue), smallEnvelope(0.32, C.pink, C.wine)],
  }));
  const loop = (y: number, side: number) => [-2, -1, 0, 1, 2].flatMap((j) => along(curve(([[0, 0], [34, -36], [76, -40], [84, -8], [44, 8], [0, 0]] as Point[]).map(([a, b]) => [cx + side * a * z * (1 - j * 0.055), y + b * z * (1 - j * 0.075)])), { length: 9, gap: 0, w: 3 * z, color: j % 2 ? C.wine : C.red }));
  const knotY = ey - th * 0.82, seal = box ? [...loop(knotY, -1), ...loop(knotY, 1), ...rose(cx, knotY - 3 * z, 12 * z, { c1: C.red, w: 3.2 * z })] : rose(cx, ey + eh * 0.585, 25 * z, { w: 3 * z });
  const drops = Array.from({ length: 9 }, (_, i) => { const r = random(i * 77 + 5); return { x: ex + ew * (0.5 + (((i * 0.382) % 1) - 0.5) * 0.5), tilt: (r() - 0.5) * 0.9, sway: r() * TAU, item: i % 5, delay: i / 9 }; });
  return {
    ground: "#b5142f", G, T, exit,
    moving: (c, p) => {
      const { back, front, lid, falling } = pieces(), open = ease((p - 0.1) / 0.16) - ease((p - 0.84) / 0.1);
      const drawLid = () => {
        c.save();
        if (box) { c.translate(cx + open * ew * 0.4, ey - th * 0.5 - open * eh * 0.3); c.rotate(open * 0.42); place(c, lid, -tw / 2, -th / 2); }
        else { const fold = Math.cos(open * Math.PI); c.translate(ex, ey); c.scale(1, Math.abs(fold) < 0.02 ? 0.02 : fold); place(c, lid, 0, 0); }
        c.restore();
      };
      c.save(); c.translate(0, (1 - ease(p / 0.08)) * h * 0.4); place(c, back, ex, ey);
      if (open > 0.5) drawLid();
      for (const drop of drops) {
        const t = clamp((p - 0.22 - drop.delay * 0.4) / 0.24);
        if (t <= 0 || t >= 1) continue;
        const from = v ? W * (0.62 + 0.34 * ((drop.delay * 3.7) % 1)) : cx + (drop.x - cx) * 2.4;
        const y = lerp(-eh * 0.5, ey + eh * 0.55, Math.pow(t, 1.25));
        // on a phone they appear under the text, never over it
        c.save(); if (v) c.globalAlpha = clamp((y - end - 34 * u) / (44 * u)); c.translate(lerp(from, drop.x, ease(t)) + Math.sin(t * 7 + drop.sway) * 13 * (1 - t), y); c.rotate((drop.tilt + Math.sin(t * 8 + drop.sway) * 0.22) * (1 - t)); placeCentered(c, falling[drop.item]); c.restore();
      }
      place(c, front, ex, ey);
      if (open <= 0.5) drawLid();
      seal.slice(0, Math.floor(seal.length * clamp((p - 0.93) / 0.07))).forEach((s) => drawStitch(c, s));
      c.restore();
    },
  };
};

/** A sewn cloth label, as tall as its text needs. */
export const note: SceneBuilder = (W, h, o) => {
  const { v, u } = frame(W, h), { copy, enter, full } = o, T: TextMap = {}, G: StitchGroup[] = [], exit = 0.5, pw = v ? W * 0.84 : W * 0.52, px = (W - pw) / 2, pad = 28 * u, i = 9 * u;
  const height = stackText(T, px + pad, 0, pw - 2 * pad, [
    { k: "title", t: copy.title, s: (v ? 29 : 42) * u, f: SERIF, c: C.white, leading: 1.2, height: 84 * u }, { k: "text", t: copy.text, s: (v ? 18.5 : 23) * u, f: SANS, c: C.mist, leading: 1.42, before: 12 * u, height: h * 0.58, min: 0.68 },
  ]) + pad * 2.1, py = (h - height) * 0.46;
  for (const item of Object.values(T)) item.y += py + pad;
  G.push({ a: 0.2, b: 0.85, needle: true, p: dashes([[px + i, py + i], [px + pw - i, py + i], [px + pw - i, py + height - i], [px + i, py + height - i], [px + i, py + i]], C.sky, 2.4) });
  G.push({ a: 0.1, b: 0.3, p: [[px + 5 * u, py + 5 * u], [px + pw - 5 * u, py + 5 * u], [px + pw - 5 * u, py + height - 5 * u], [px + 5 * u, py + height - 5 * u]].flatMap(([a, b]): Stitch[] => { const e = 8 * u; return [[a - e, b - e, a + e, b + e, 3 * u, C.red], [a + e, b - e, a - e, b + e, 3 * u, C.red]]; }) });
  const fx = px + pw * 0.86, fy = py + height, edge = W * (enter < 0.5 ? 0.035 : 0.965);
  G.push({ a: 0.6, b: 1, p: [...leaf(fx, fy, -2.9, 40 * u, 10 * u), ...leaf(fx, fy, 0.4, 34 * u, 9 * u), ...flower(fx, fy, 27 * u, { c0: C.red, c1: C.blush, s: 6, w: 1.5 * u }), ...daisy(fx - 36 * u, fy + 8 * u, 13 * u)] });
  G.push({ a: 0, b: 0.9, p: redThread([[W * enter, 0], [edge, Math.min(py * 0.6, h * 0.1)], [edge, py + height * 0.5], [edge, Math.min(h * 0.96, py + height + 30 * u)], [W * exit, full]]) });
  return {
    ground: lightGround(o), G, T, exit,
    before: (c) => {
      c.save(); c.shadowColor = "rgba(1,12,28,.45)"; c.shadowBlur = 24; c.shadowOffsetY = 12; c.fillStyle = C.blue; c.fillRect(px, py, pw, height); c.restore();
      c.save(); c.beginPath(); c.rect(px, py, pw, height); c.clip(); drawCloth(c, W, h, C.blue); drawFolds(c, W, h, 0.8, false); c.restore();
    },
  };
};
