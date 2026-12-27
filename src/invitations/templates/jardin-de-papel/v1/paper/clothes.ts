import type { Facts } from "@/invitations/kit/scenes/facts";
import type { Garden } from "./journey";
import { CREAM, cut, lerp, mix, place, type Ink, type Piece, type Point } from "./material";

export type Garment = "long" | "midi" | "short" | "suit" | "jacket" | "shirt";
export const OUTFITS: Record<NonNullable<Facts["dress"]>["code"], Garment[]> = { formal: ["long", "suit"], semi_formal: ["midi", "jacket"], smart_casual: ["short", "shirt"], unspecified: ["long", "shirt", "short"] };
/** The shoulders of every garment are at the top of a 130 x 250 box, on the clip that holds it. */
export const GARMENT = { w: 130, h: 250 };

/** Clothes of folded paper. They never use a reserved color. */
export function garment(name: Garment, { flowers }: Garden, reserved: ReadonlySet<string>): Piece {
  const choose = (...options: Array<[string, string]>) => (options.find(([color]) => !reserved.has(color)) ?? options[options.length - 1])[1];
  const gown = choose(["rosa", "#ef5f90"], ["rojo", "#d3334f"], ["azul", "#3f8fca"], ["morado", "#8a56c2"], ["", "#2f9a7e"]), suit = choose(["azul", "#2a5a96"], ["negro", "#34364a"], ["", "#77808f"]), white = reserved.has("blanco") ? "#cfe8f6" : CREAM;
  return cut(GARMENT.w, GARMENT.h, (c) => {
    c.translate(GARMENT.w / 2, 6);
    const sheet = (color: string, points: Point[], side = 1, deep = false) => {
      c.save(); if (deep) { c.shadowColor = "rgba(40,0,40,.3)"; c.shadowBlur = 12; c.shadowOffsetY = 6; }
      c.fillStyle = color; c.beginPath(); points.forEach(([x, y]) => c.lineTo(x * side, y)); c.closePath(); c.fill(); c.shadowColor = "transparent"; c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 1; c.stroke(); c.restore();
    };
    if (name === "long" || name === "midi" || name === "short") {
      const [length, flare] = { long: [236, 57], midi: [172, 48], short: [146, 52] }[name], waist = 70, folds = 9, dark = mix(gown, "#3a0a30", 0.22), pale = mix(gown, "#ffffff", 0.2);
      // The skirt is pleated like a fan.
      const at = (i: number, t: number): Point => { const side = (i / folds - 0.5) * 2; return [side * lerp(13, flare, t), lerp(waist, length - side * side * 9 - (i % 2 ? 0 : 4), t)]; };
      sheet(gown, [at(0, 0), ...Array.from({ length: folds + 1 }, (_, i) => at(i, 1)), at(folds, 0)], 1, true);
      for (let i = 0; i < folds; i++) sheet(i % 2 ? pale : dark, [at(i, 0), at(i, 1), at(i + 1, 1), at(i + 1, 0)]);
      const bodice: Point[] = name === "short" ? [[0, 27], [9, 16], [13, 3], [20, 0], [35, 13], [31, 35], [21, 31], [17, 50], [14, 72], [0, 74]] : [[0, 28], [11, 18], [14, 0], [19, 0], [21, 26], [17, 48], [14, 72], [0, 74]];
      sheet(mix(gown, "#ffffff", 0.08), bodice, 1, true); sheet(dark, bodice, -1);
      sheet("#ffcf5a", [[-15, 67], [15, 67], [15, 75], [-15, 75]]);
      place(c, flowers.cream, 10, 71, 0.16);
      if (name === "long") for (const [x, y, size] of [[-31, 214, 0.17], [2, 224, 0.2], [33, 210, 0.16]]) place(c, flowers.white, x, y, size);
      if (name === "short") for (const [x, y, size] of [[-26, 128, 0.14], [4, 134, 0.16], [30, 122, 0.13]]) place(c, flowers.white, x, y, size);
      return;
    }
    const casual = name === "shirt", cloth = casual ? white : suit, dark = mix(cloth, casual ? "#e2a469" : "#0c1026", 0.24), trousers = casual ? "#c59659" : name === "jacket" ? "#9a9cb8" : mix(suit, "#0c1026", 0.14), sleeve = casual ? 54 : 112, sides = [1, -1];
    for (const side of sides) sheet(side > 0 ? trousers : mix(trousers, "#ffffff", 0.12), [[0, 100], [28, 100], [30, 218], [6, 218], [1, 128]], side, true);
    for (const side of sides) sheet(dark, [[34, 8], [48, 20], [53, sleeve], [38, sleeve + 2], [33, 44]], side, true);
    for (const side of sides) sheet(side > 0 ? cloth : mix(cloth, "#ffffff", 0.14), [[0, 6], [10, 0], [38, 10], [36, 42], [35, 114], [0, 117]], side, true);
    if (casual) for (const side of sides) sheet(dark, [[0, 17], [10, 0], [17, 9], [6, 22]], side);
    else {
      sheet(white, [[-11, 0], [11, 0], [0, name === "jacket" ? 64 : 52]]);
      for (const side of sides) sheet(dark, [[10, 0], [19, 7], [14, 32], [1, 58]], side, true);
      if (name === "suit") for (const side of sides) sheet(reserved.has("vino") ? "#ffcf5a" : "#a3124a", [[0, 8], [11, 2], [11, 16], [0, 11]], side);
    }
    for (const y of casual ? [34, 55, 76, 97] : [73, 88]) button(c, y);
  });
}
const button = (c: Ink, y: number) => { c.fillStyle = "#ffcf5a"; c.beginPath(); c.arc(3.5, y, 2.6, 0, 7); c.fill(); };
