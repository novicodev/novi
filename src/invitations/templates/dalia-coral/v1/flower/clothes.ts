import type { Facts } from "@/invitations/kit/scenes/facts";
import { lerp, mix, petal, TAU, type Ink, type Point } from "./material";

export type Garment = "long" | "midi" | "short" | "suit" | "jacket" | "shirt";
export const OUTFITS: Record<NonNullable<Facts["dress"]>["code"], Garment[]> = { formal: ["long", "suit"], semi_formal: ["midi", "jacket"], smart_casual: ["short", "shirt"], unspecified: ["long", "shirt", "short"] };
/** Every garment hangs from the middle of the top of a 170 x 290 box. */
export const GARMENT = { w: 170, h: 290 };

/** Clothes drawn for a hanger. The skirts are made of petals. They never use a reserved color. */
export function garment(c: Ink, name: Garment, reserved: ReadonlySet<string>) {
  const choose = (...options: Array<[string, string]>) => (options.find(([color]) => !reserved.has(color)) ?? options[options.length - 1])[1];
  const gown = choose(["vino", "#a3203f"], ["fucsia", "#c2256f"], ["morado", "#7a3f9c"], ["azul", "#2f6fae"], ["", "#2f8f7a"]), suit = choose(["azul", "#2b3f66"], ["negro", "#34303c"], ["", "#77707e"]), white = reserved.has("blanco") ? "#d6e6f0" : "#fffaf6", gold = "#d99a3c";
  const sheet = (color: string, points: Point[], side = 1) => { c.save(); c.shadowColor = "rgba(86,12,34,.24)"; c.shadowBlur = 9; c.shadowOffsetY = 4; c.fillStyle = color; c.beginPath(); points.forEach(([x, y]) => c.lineTo(x * side, y)); c.closePath(); c.fill(); c.restore(); };
  // The hanger.
  c.strokeStyle = gold; c.lineWidth = 3; c.lineCap = "round"; c.beginPath(); c.arc(0, -19, 7, -Math.PI, 0.9); c.lineTo(0, -8); c.moveTo(-34, 10); c.quadraticCurveTo(-10, -7, 0, -8); c.quadraticCurveTo(10, -7, 34, 10); c.stroke();
  if (name === "long" || name === "midi" || name === "short") {
    const [length, flare] = { long: [262, 66], midi: [198, 60], short: [160, 58] }[name], waist = 78, rows = name === "long" ? 4 : name === "midi" ? 3 : 2;
    for (let row = rows - 1; row >= 0; row--) {
      // Each row of petals hangs over the one below it, darker near the waist.
      const y = lerp(waist, length, (row + 1) / rows), half = lerp(16, flare, (row + 1) / rows) * 0.86, count = 4 + row, side = (y - lerp(waist, length, row / rows)) * 1.3 + 34;
      for (const odd of [0, 1]) for (let i = odd; i < count; i += 2) { const k = (i / (count - 1)) * 2 - 1; petal(c, 1, k * half, y - side * 0.42, side, Math.PI - k * 0.42, 1, mix(gown, "#ffffff", 0.04 + row * 0.08 + odd * 0.1)); }
    }
    const bodice: Point[] = name === "short" ? [[0, 30], [12, 17], [15, 2], [30, 5], [28, 32], [18, 54], [16, 84], [0, 88]] : [[0, 32], [14, 20], [22, 2], [27, 4], [25, 32], [18, 54], [16, 84], [0, 88]];
    sheet(gown, bodice); sheet(mix(gown, "#ffffff", 0.1), bodice, -1); sheet(gold, [[-17, 76], [17, 76], [17, 83], [-17, 83]]);
    return;
  }
  const casual = name === "shirt", cloth = casual ? white : suit, dark = mix(cloth, casual ? "#e2a489" : "#0f0a1c", 0.26), trousers = casual ? "#b98a5c" : name === "jacket" ? "#a3949c" : mix(suit, "#0f0a1c", 0.14), sleeve = casual ? 62 : 128, sides = [1, -1];
  for (const side of sides) sheet(side > 0 ? trousers : mix(trousers, "#ffffff", 0.1), [[0, 110], [32, 110], [33, 256], [7, 256], [1, 148]], side);
  for (const side of sides) sheet(dark, [[38, 10], [54, 24], [59, sleeve], [42, sleeve + 3], [37, 50]], side);
  for (const side of sides) sheet(side > 0 ? cloth : mix(cloth, "#ffffff", 0.1), [[0, 8], [12, 0], [43, 11], [41, 48], [40, 130], [0, 133]], side);
  if (casual) for (const side of sides) sheet(dark, [[0, 20], [12, 0], [20, 10], [7, 25]], side);
  else {
    sheet(white, [[-13, 0], [13, 0], [0, name === "jacket" ? 72 : 60]]);
    for (const side of sides) sheet(dark, [[11, 0], [22, 8], [17, 36], [1, 66]], side);
    if (name === "suit") for (const side of sides) sheet(reserved.has("rojo") ? gold : "#d63631", [[0, 10], [13, 3], [13, 18], [0, 13]], side);
    petal(c, 0, -26, 36, 26, -0.5, 1, reserved.has("coral") || reserved.has("rojo") ? "#e9b95a" : ""); petal(c, 1, -20, 35, 24, 0.6, 1, reserved.has("coral") || reserved.has("rojo") ? "#e9b95a" : "");
  }
  for (const y of casual ? [38, 62, 86, 110] : [84, 102]) { c.fillStyle = casual ? "#c98f72" : gold; c.beginPath(); c.arc(4, y, 2.8, 0, TAU); c.fill(); }
}
