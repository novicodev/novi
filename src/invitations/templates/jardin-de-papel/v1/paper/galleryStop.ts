import { canDraw, drawCover, placePhotos, rowsOf } from "@/invitations/kit/gallery/placed";
import { pieces, type Drawing, type StopContext } from "./journey";
import { bodyRow } from "./layout";
import { clamp, cut, flat, mix, part, place, shadow, TAU, type Ink, type Piece } from "./material";

/** Every frame is another sheet and another cut, so the photos never look like one grid. */
const PAPERS = ["#fffaf2", "#ffb0c6", "#ffe59a", "#d3bdf5", "#ffc79c", "#c4ead2", "#bbe2f2", "#ffd0dc"];
const CUTS = ["arch", "stamp", "oval", "ticket", "scallop"] as const;
type Cut = (typeof CUTS)[number];
const EDGE = 14;

/** The outline of a frame, `inset` from its edge. Only the outer one has teeth. */
function outline(c: Ink, kind: Cut, w: number, h: number, inset: number) {
  const x = EDGE + inset, y = EDGE + inset, a = w - 2 * inset, b = h - 2 * inset, outer = !inset;
  c.beginPath();
  if (kind === "arch") { const r = a / 2, rise = Math.min(r, b * 0.42); c.moveTo(x, y + b); c.lineTo(x, y + rise); c.ellipse(x + r, y + rise, r, rise, 0, Math.PI, 0); c.lineTo(x + a, y + b); c.closePath(); return; }
  if (kind === "oval") { c.ellipse(x + a / 2, y + b / 2, a / 2, b / 2, 0, 0, TAU); return; }
  if (kind === "ticket") { const r = Math.min(a, b) * 0.12; c.moveTo(x + r, y); c.lineTo(x + a - r, y); c.arc(x + a, y, r, Math.PI, Math.PI / 2, true); c.lineTo(x + a, y + b - r); c.arc(x + a, y + b, r, -Math.PI / 2, Math.PI, true); c.lineTo(x + r, y + b); c.arc(x, y + b, r, 0, -Math.PI / 2, true); c.lineTo(x, y + r); c.arc(x, y, r, Math.PI / 2, 0, true); c.closePath(); return; }
  if (!outer) { c.roundRect(x, y, a, b, kind === "scallop" ? 10 : 2); return; }
  // The teeth of a stamp go in; the waves of a doily go out.
  const across = Math.round(a / 13), down = Math.round(b / 13), stepX = a / across, stepY = b / down, inward = kind === "stamp";
  c.moveTo(x, y);
  for (let i = 0; i < across; i++) c.arc(x + (i + 0.5) * stepX, y, stepX * (inward ? 0.3 : 0.5), Math.PI, 0, inward);
  c.lineTo(x + a, y); for (let i = 0; i < down; i++) c.arc(x + a, y + (i + 0.5) * stepY, stepY * (inward ? 0.3 : 0.5), -TAU / 4, TAU / 4, inward);
  c.lineTo(x + a, y + b); for (let i = across - 1; i >= 0; i--) c.arc(x + (i + 0.5) * stepX, y + b, stepX * (inward ? 0.3 : 0.5), 0, Math.PI, inward);
  c.lineTo(x, y + b); for (let i = down - 1; i >= 0; i--) c.arc(x, y + (i + 0.5) * stepY, stepY * (inward ? 0.3 : 0.5), TAU / 4, -TAU / 4, inward);
  c.closePath();
}
function framed(kind: Cut, w: number, h: number, paper: string, image?: HTMLImageElement): Piece {
  const border = clamp(Math.min(w, h) * 0.07, 6, 14);
  return cut(w + 2 * EDGE, h + 2 * EDGE, (c) => {
    shadow(c, 7, 4, 0.36); c.fillStyle = paper; outline(c, kind, w, h, 0); c.fill(); flat(c);
    c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 1.2; c.stroke();
    c.save(); outline(c, kind, w, h, border); c.clip();
    if (canDraw(image)) drawCover(c, image, EDGE + border, EDGE + border, w - 2 * border, h - 2 * border); else { c.fillStyle = mix(paper, "#3fa39a", 0.28); c.fillRect(0, 0, w + 2 * EDGE, h + 2 * EDGE); }
    // The frame is above the photo, so its edge throws a shadow on it.
    c.strokeStyle = "rgba(20,8,30,.24)"; c.lineWidth = 5; outline(c, kind, w, h, border); c.stroke(); c.restore();
  });
}

/** Photos in frames of cut paper, hung from strings between the leaves. They turn around, swing a little and stay still. */
export const gallery = ({ facts, W, H, tall, u, cx, cy, theme, texts, stage, refresh }: StopContext): Drawing => {
  const { flowers, roses, leaves } = pieces(), greens = leaves(theme), n = facts.gallery.length, rows = rowsOf(n, tall);
  const info = texts.stack((tall ? 340 : 440) * u, [{ key: "title", size: (tall ? 31 : 50) * u, color: theme.title, leading: 1.1, height: (tall ? 76 : 190) * u }, bodyRow("text", (tall ? 16.5 : 20) * u, theme.soft, { before: 4 * u })]);
  const gap = (tall ? 14 : 0) * u, room = tall ? H * 0.925 - info.height - gap : H * 0.86, peg = 17 * u, deep = Math.min(room / rows.length, (tall ? 380 : 620) * u), top = tall ? cy - (info.height + gap + deep * rows.length) / 2 : cy - info.height / 2;
  info.place(tall ? cx : cx - 330 * u, top);
  const wide = tall ? W * 0.93 : 620 * u, middle = tall ? cx : cx + 255 * u, first = (tall ? top + info.height + gap : cy - (deep * rows.length) / 2) + 5 * u, half = tall ? W * 0.56 : wide / 2 + 18 * u;
  const line = (row: number) => first + row * deep, sag = (x: number, row: number) => line(row) + (1 - ((x - middle) / half) ** 2) * 9 * u;

  const photos = placePhotos(stage, () => { for (const item of hung) if (!item.ready && canDraw(item.image)) { item.front = item.cut(); item.ready = true; } refresh(); });
  const hung = rows.flatMap((count, row) => {
    const before = rows.slice(0, row).reduce((sum, value) => sum + value, 0), cell = wide / count, h = deep - peg - 20 * u, w = Math.min(cell * 0.92, h * (count === 1 ? 1.12 : 0.92));
    return Array.from({ length: count }, (_, i) => {
      const index = before + i, x = middle + (i - (count - 1) / 2) * cell, y = sag(x, row), kind = CUTS[index % CUTS.length], paper = PAPERS[index % PAPERS.length], image = photos[index]?.image, ready = canDraw(image);
      texts.hold(photos[index]?.button, x - w / 2, y + peg * 0.5, w, h);
      const cutFront = () => framed(kind, w, h, paper, image);
      return { x, y, w, h, image, ready, tilt: ((index * 37) % 5 - 2) * 0.012, cut: cutFront, front: cutFront(), back: cut(w + 2 * EDGE, h + 2 * EDGE, (c) => { shadow(c, 7, 4, 0.36); c.fillStyle = mix(paper, "#3a0a30", 0.09); outline(c, kind, w, h, 0); c.fill(); flat(c); place(c, flowers[theme.flowers[index % 3]], EDGE + w / 2, EDGE + h / 2, Math.min(w, h) / 190); }) };
    });
  });
  return { draw(c, t) {
    rows.forEach((_, row) => {
      c.strokeStyle = "#7a4a2c"; c.lineWidth = 2.2 * u; c.beginPath(); for (let i = 0; i <= 24; i++) { const x = middle - half + (half * i) / 12; c.lineTo(x, sag(x, row)); } c.stroke();
      if (!tall) for (const side of [-1, 1]) { place(c, greens[row % 2], middle + side * half, line(row), u * 0.5, side > 0 ? 2.6 : 0.5, 0.1); place(c, side > 0 === Boolean(row) ? roses[0] : flowers.cream, middle + side * half, line(row), u * 0.5, 1); }
    });
    hung.forEach(({ x, y, w, h, front, back, tilt }, i) => {
      // One after another, each sheet turns on its string and shows its photo.
      const from = 0.02 + (0.38 * i) / n, turn = Math.cos(part(t, from, from + 0.4) * Math.PI), sway = Math.sin(t * 11 + i * 1.7) * 0.06 * (1 - t) + tilt;
      c.save(); c.translate(x, y); c.rotate(sway);
      c.save(); c.scale(Math.max(0.03, Math.abs(turn)), 1); place(c, turn > 0 ? back : front, 0, peg * 0.5 - EDGE, 1, 0, 0.5, 0); c.restore();
      for (const side of w > 150 * u ? [-1, 1] : [0]) { const px = side * w * 0.2; c.fillStyle = "#e8b04a"; c.beginPath(); c.roundRect(px - 3.2 * u, -7 * u, 6.4 * u, 21 * u, 2 * u); c.fill(); c.fillStyle = "rgba(90,40,0,.3)"; c.fillRect(px - 3.2 * u, 1 * u, 6.4 * u, 1.6 * u); }
      const bloom = part(t, from + 0.3, from + 0.55), corner = i % 2 ? 1 : -1;
      place(c, i % 3 === 1 ? roses[i % 2 ? 1 : 0] : flowers[theme.flowers[i % 3]], corner * w * 0.44, peg * 0.5 + h * 0.95, (Math.min(w, h) / 330) * bloom, bloom + i);
      c.restore();
    });
  } };
};
