import { canDraw, drawCover, placePhotos, rowsOf } from "@/invitations/kit/gallery/placed";
import type { Drawing, StopContext } from "./journey";
import { bodyRow } from "./layout";
import { BODY, clamp, ease, lerp, mix, newCanvas, petal, write, type Ink } from "./material";

type Box = { x: number; y: number; w: number; h: number };
/** The edge of a petal, from one side to the other. `k` is how much it bends, and `odd` which side is higher. */
function edge(c: Ink, { x, w }: Box, y: number, k: number, odd: boolean, back = false) {
  const at = (share: number) => x + w * (odd ? share : 1 - share), points: Array<[number, number]> = [[0, 0.8], [0.3, 0.75], [0.42, -1.05], [0.74, -0.8], [0.86, -0.72], [0.94, -0.5], [1, -0.3]], list = points.map(([share, bend]) => [at(share), y + k * bend] as const);
  if (odd === back) list.reverse();
  c.lineTo(...list[0]); c.bezierCurveTo(...list[1], ...list[2], ...list[3]); c.bezierCurveTo(...list[4], ...list[5], ...list[6]);
}
/** A photo ends in the edge of a petal, above and below. */
function outline(c: Ink, box: Box, k: number, odd: boolean) { c.beginPath(); edge(c, box, box.y + k, k, odd); edge(c, box, box.y + box.h - k, k, !odd, true); c.closePath(); }

/** Each photo rises over the one before with the edge of a petal, the same way the page changes color. */
export const gallery = ({ facts, W, H, full, tall, u, left, theme, texts, still, stage, style, text, refresh, visit }: StopContext): Drawing => {
  const n = facts.gallery.length, top = H * (tall ? 0.055 : 0.3), several = n > 1;
  const title = texts.stack(tall ? W * 0.62 : W * 0.3, [{ key: "title", size: (tall ? 42 : 72) * u, color: theme.title, leading: 1.08 }]);
  const hint = texts.stack(tall ? W * 0.64 : W * 0.24, [bodyRow("text", (tall ? 16 : 20) * u, theme.text, { leading: 1.28 })]);
  const under = title.place(left, top);
  hint.place(left, tall ? H * 0.965 - hint.height : under + (several ? 74 : 22) * u);
  const area: Box = tall ? { x: 0, y: under + 14 * u, w: W, h: H * 0.965 - hint.height - 14 * u - under - 14 * u } : { x: W * 0.4, y: 0, w: W * 0.6, h: full };
  const rows = still ? rowsOf(n, tall) : [], bend = (tall ? 20 : 26) * u;

  /** As tall as the photo asks for, so a portrait is seen whole and a landscape keeps its sides. */
  const boxOf = (i: number): Box => {
    if (still) {
      let row = 0, first = 0;
      while (i >= first + rows[row]) first += rows[row++];
      const gap = 10 * u, w = (area.w - gap * (rows[row] - 1)) / rows[row], h = (area.h - gap * (rows.length - 1)) / rows.length;
      return { x: area.x + (i - first) * (w + gap), y: area.y + row * (h + gap), w, h };
    }
    const image = photos[i]?.image, ratio = canDraw(image) ? image.naturalWidth / image.naturalHeight : 0.75, h = Math.min(area.h, Math.max(area.w / ratio + 2 * bend, area.w * 0.86));
    return { ...area, y: area.y + (area.h - h) / 2, h };
  };
  const photos = placePhotos(stage, () => { settle(); refresh(); });
  const settle = () => photos.forEach(({ button }, i) => { const { x, y, w, h } = boxOf(i); style(button, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }); });
  settle();

  // Drawn once at the size of the screen. Three are enough: the one that is seen, the one that comes and the one before.
  const kept = new Map<number, HTMLCanvasElement>(), sharp = Math.min(tall ? 2 : 1.25, window.devicePixelRatio || 1);
  const pictureOf = (i: number, { w, h }: Box) => {
    const image = photos[i]?.image;
    let found = kept.get(i);
    if (!found) {
      if (!canDraw(image)) return null;
      found = newCanvas(w * sharp, h * sharp);
      const c = found.getContext("2d")!; c.scale(sharp, sharp); drawCover(c, image, 0, 0, w, h);
      if (kept.size > 2 && !still) { const [old, canvas] = kept.entries().next().value!; canvas.width = canvas.height = 0; kept.delete(old); }
    } else kept.delete(i);
    kept.set(i, found);
    return found;
  };
  const show = (c: Ink, i: number, shift = 0) => {
    const box = boxOf(i), picture = pictureOf(i, box), odd = i % 2 === 1;
    c.save(); c.translate(0, shift); outline(c, box, still ? bend * 0.5 : bend, odd);
    if (!picture) { c.fillStyle = mix(theme.back, "#d63631", 0.2); c.fill(); c.restore(); return; }
    c.clip(); c.drawImage(picture, box.x, box.y, box.w, box.h); c.restore();
  };

  /** Which photo is on top, and how much of the next one has risen. */
  const read = (t: number) => { const steps = clamp((t - 0.06) / 0.9) * (n - 1), now = Math.min(n - 1, Math.floor(steps)); return { now, next: ease((steps - now - 0.35) / 0.65) }; };
  let active = -1;
  const activate = (i: number) => { if (i === active) return; active = i; photos.forEach(({ button }, k) => style(button, { pointerEvents: k === i ? "auto" : "none", zIndex: k === i ? "2" : "1" })); };
  if (!still) photos.forEach(({ button }, i) => button.addEventListener("focus", () => { if (button.matches(":focus-visible")) requestAnimationFrame(() => visit(several ? 0.06 + (0.9 * (i + 0.12)) / (n - 1) : 0.5)); }));

  return {
    draw(c, t) {
      if (still) { photos.forEach((_, i) => show(c, i)); return; }
      const { now, next } = read(t);
      activate(next > 0.5 ? now + 1 : now);
      show(c, now, -next * full * 0.05);
      // The next photo comes from under the hint, so the hint waits.
      const waits = text("text");
      if (waits && next > 0) waits.style.opacity = String(Number(waits.style.opacity) * clamp(1 - Math.sin(next * Math.PI) * 2));
      if (next > 0) {
        const odd = now % 2 === 0, k = Math.sin(next * Math.PI) * full * 0.13 + bend, y = lerp(full + k, area.y - k, next), cover: Box = { ...area, h: full };
        const line = () => { c.beginPath(); edge(c, cover, y, k, odd); };
        c.save(); line();
        // The petal throws a soft shadow on the photo that stays under it.
        c.save(); c.lineCap = "round"; for (const [width, alpha] of [[26, 0.05], [15, 0.07], [6, 0.1]]) { c.strokeStyle = `rgba(86,12,34,${alpha * clamp((1 - next) * 4)})`; c.lineWidth = width * u; c.stroke(); } c.restore();
        c.lineTo(area.x + area.w, full + 9); c.lineTo(area.x, full + 9); c.closePath(); c.fillStyle = theme.back; c.fill(); c.clip();
        show(c, now + 1, (1 - next) * full * 0.22);
        c.restore();
      }
      if (several) write(c, `${active + 1} de ${n}`, tall ? W - left : left, tall ? under - 13 * u : under + 44 * u, (tall ? 19 : 24) * u, theme.strong, { family: BODY, align: tall ? "right" : "left" });
    },
    over(c, t) {
      const box = boxOf(clamp(active, 0, n - 1)), low = Math.min(box.y + box.h, H * 0.97);
      petal(c, 1, W - 26 * u, low - 12 * u, 128 * u, 2.3 + t * 0.5, 0.8);
      petal(c, 3, W - 92 * u, low + 12 * u, 88 * u, 1.2 - t * 0.4, 0.65);
      if (tall) petal(c, 2, 8 * u, area.y + 2 * u, 92 * u, -0.7 + t * 0.3, 0.75);
    },
  };
};
