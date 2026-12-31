import type { Facts } from "@/invitations/kit/scenes/facts";
import { flower } from "./ornaments";
import { C, disc, glass, lerp, mesh, mix, type Ink, type Point, type Shape } from "./material";

export type Garment = "long" | "midi" | "short" | "suit" | "jacket" | "shirt";
export const OUTFITS: Record<NonNullable<Facts["dress"]>["code"], Garment[]> = { formal: ["long", "suit"], semi_formal: ["midi", "jacket"], smart_casual: ["short", "shirt"], unspecified: ["long", "shirt", "short"] };

/** Clothes cut in glass inside a window of `w` x `h`. They never use a reserved color. */
export function drawGarment(c: Ink, garment: Garment, { w, h, k, u, reserved }: { w: number; h: number; k: number; u: number; reserved: ReadonlySet<string> }) {
  const choose = (...options: Array<[string, string]>) => (options.find(([name]) => !reserved.has(name)) ?? options[options.length - 1])[1], cx = w / 2;
  const gown = choose(["rosa", "#ee6f9b"], ["rojo", "#e0344f"], ["azul", "#4c9ad6"], ["morado", "#9a62d0"], ["", "#3fa27e"]), suit = choose(["azul", "#2f5fa8"], ["negro", "#3a3550"], ["", "#7d7f95"]), white = reserved.has("blanco") ? "#a8d8f0" : C.milk;
  mesh(c, { x: 0, y: 0, w, h }, 3, 7, (a, b, chance) => mix(mix("#79b7e2", "#ffd79a", b), "#fff3cf", Math.max(0, 1 - Math.hypot(a - 0.5, b - 0.4) * 2) * 0.6 + chance * 0.15), { seed: garment.length * 3, line: 2.2 * u });
  const at = (points: Shape, top: number, side = 1): Shape => points.map(([a, b]) => [cx + side * a * k, top + b * k]);

  if (garment === "long" || garment === "midi" || garment === "short") {
    const [length, flare] = { long: [238, 50], midi: [172, 42], short: [146, 44] }[garment], top = (h - length * k) * 0.55, dark = mix(gown, "#5a1040", 0.35), pale = mix(gown, "#fff1dc", 0.45), waist = 68;
    const fold = (side: number, t: number): Point => [side * lerp(13, flare, Math.pow(t, 0.8)), lerp(waist, length - Math.abs(side) * 5, t)];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5 - 0.5) * 2, b = ((i + 1) / 5 - 0.5) * 2, steps = Array.from({ length: 9 }, (_, j) => j / 8);
      glass(c, at([...steps.map((t) => fold(a, t)), ...steps.reverse().map((t) => fold(b, t))], top), i % 2 ? mix(gown, pale, 0.35) : mix(gown, dark, 0.25), { w: 2.4 * u });
    }
    const bodice: Shape = garment === "short" ? [[0, 24], [9, 14], [13, 2], [20, 0], [33, 12], [30, 32], [21, 30], [17, 48], [13, 66], [0, 68]] : [[0, 26], [10, 17], [13, 0], [18, 0], [20, 24], [17, 46], [13, 66], [0, 68]];
    glass(c, at(bodice, top), dark, { w: 2.4 * u }); glass(c, at(bodice, top, -1), mix(dark, gown, 0.5), { w: 2.4 * u });
    glass(c, at([[-14, 64], [14, 64], [14, 72], [-14, 72]], top), C.amber, { w: 2 * u, streaks: false });
    flower(c, cx + 9 * k, top + 68 * k, 10 * k, { n: 5, inner: C.amber, outer: C.milk, w: 1.4 * u, seed: 3 });
    const scattered: Shape = garment === "long" ? [[-28, 206], [0, 220], [28, 204], [-14, 176], [16, 180]] : garment === "short" ? [[-22, 124], [4, 130], [26, 118], [-6, 100]] : [];
    for (const [x, y] of at(scattered, top)) flower(c, x, y, 8 * k, { n: 5, inner: C.amber, outer: C.milk, w: 1.2 * u, seed: 5 });
    return;
  }
  const casual = garment === "shirt", top = (h - 208 * k) * 0.5, cloth = casual ? white : suit, dark = mix(cloth, casual ? "#e7b98a" : "#140a26", 0.3), trousers = casual ? "#c99a5e" : garment === "jacket" ? "#8d8fae" : mix(suit, "#140a26", 0.2), sleeve = casual ? 50 : 104, sides = [-1, 1];
  for (const side of sides) {
    glass(c, at([[0, 96], [27, 96], [28, 208], [6, 208], [1, 124]], top, side), side > 0 ? trousers : mix(trousers, "#ffffff", 0.12), { w: 2.4 * u });
    glass(c, at([[34, 8], [46, 18], [50, sleeve], [37, sleeve + 2], [33, 40]], top, side), dark, { w: 2.4 * u });
    glass(c, at([[0, 5], [9, 0], [36, 9], [34, 40], [33, 110], [0, 112]], top, side), side > 0 ? cloth : mix(cloth, "#fff4dc", 0.16), { w: 2.4 * u });
  }
  const trim = { w: 2 * u, streaks: false };
  if (casual) for (const side of sides) glass(c, at([[0, 16], [9, 0], [16, 8], [6, 20]], top, side), dark, trim);
  else {
    glass(c, at([[-10, 0], [10, 0], [0, garment === "jacket" ? 62 : 50]], top), white, trim);
    for (const side of sides) glass(c, at([[9, 0], [18, 6], [13, 30], [1, 56]], top, side), dark, trim);
    if (garment === "suit") for (const side of sides) glass(c, at([[0, 7], [10, 2], [10, 14], [0, 10]], top, side), reserved.has("fucsia") ? C.amber : C.fuchsia, { w: 1.6 * u, streaks: false });
  }
  for (const y of casual ? [32, 52, 72, 92] : [70, 84]) glass(c, disc(cx + 3 * k, top + y * k, 2.6 * k, 12), C.amber, { w: u, streaks: false });
}
