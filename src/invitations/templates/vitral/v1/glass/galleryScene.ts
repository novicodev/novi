import { canDraw, drawCover, placePhotos, rowsOf } from "@/invitations/kit/gallery/placed";
import type { Scene } from "@/invitations/kit/scenes/stage";
import { groundOf, paint, part, screenOf, stack } from "./layout";
import { arch, BODY, C, clamp, ease, glass, lead, mesh, mix, trace, within, type Ink, type Shape } from "./material";
import { flower, leaf, rose } from "./ornaments";
import { frame, Window } from "./window";

/** One large window where every photo is a pane between leads. The sun crosses it and lights them one by one. */
export const gallery: Scene = {
  screens: (facts) => 1.35 + facts.gallery.length * 0.12,
  mount(context) {
    const { facts, W, H, stage, style } = context, { tall, u } = screenOf(context), ground = groundOf("gallery", facts), n = facts.gallery.length, align = tall ? "center" : "left";
    const texts = stack(context, tall ? W * 0.88 : W * 0.28, [
      { key: "title", size: (tall ? 31 : 56) * u, color: ground.title, leading: 1.14, height: (tall ? 74 : 260) * u, align },
      { key: "text", size: Math.max(14.5, (tall ? 16 : 20) * u), family: BODY, color: ground.soft, leading: 1.36, before: (tall ? 3 : 14) * u, align },
    ]), top = tall ? H * 0.035 : (H - texts.height) / 2;
    texts.place(tall ? W * 0.06 : W * 0.07, top);

    const y = tall ? top + texts.height + 20 * u : H * 0.06, h = (tall ? H * 0.965 : H * 0.94) - y, w = tall ? W * 0.9 : Math.min(W * 0.54, h * 1.05), x = tall ? W * 0.05 : W * 0.95 - w;
    const rows = rowsOf(n, tall), rise = rows.length > 2 ? 0.16 : 0.24, opening = arch(0, 0, w, h, rise), side = 17 * u, gap = 11 * u, crown = w * rise * 0.74 + 12 * u;
    // A row with one photo is taller, so a wide pane does not cut it so much.
    const shares = rows.map((count) => (count === 1 ? 1.25 : 1)), unit = (h - crown - side - gap * (rows.length - 1)) / shares.reduce((sum, share) => sum + share, 0);
    let low = crown;
    const panes = rows.flatMap((count, row) => {
      const height = unit * shares[row], width = (w - 2 * side - gap * (count - 1)) / count, from = low;
      low += height + gap;
      return Array.from({ length: count }, (_, i) => ({ x: side + i * (width + gap), y: from, w: width, h: height, shape: arch(0, 0, width, height, row ? 0.1 : Math.min(0.26, (height / width) * 0.22)) }));
    });

    const around = new Window(w, h, (c) => within(c, opening, () => {
      mesh(c, { x: 0, y: 0, w, h }, 6, Math.max(7, Math.round((6 * h) / w)), (a, b, chance) => mix(mix(mix("#f6b13d", "#d8437c", clamp(b * 2.2)), "#2f6d97", clamp(b * 1.5 - 0.35)), "#fff0cf", chance * 0.3), { seed: 12, line: 2.4 * u });
      const k = Math.min(w / 350, crown / 78), cx = w / 2, cy = crown * 0.52;
      for (const s of [-1, 1]) for (const [a, b, length, color] of [[0.12, 34, 62, C.leaf], [-0.2, 28, 46, C.lime]] as const) leaf(c, cx + s * b * k, cy + 4 * k, s > 0 ? a : Math.PI - a, length * k, length * 0.25 * k, { color, w: 2.4 * k });
      for (const s of [-1, 1]) rose(c, cx + s * 104 * k, cy + 15 * k, 17 * k, { inner: C.coral, outer: "#ffc9a0", seed: 5 + s, w: 2 * k });
      flower(c, cx, cy, 34 * k, { seed: 3, turn: 0.3, w: 2.6 * k });
      for (const pane of panes) { c.save(); c.translate(pane.x, pane.y); glass(c, pane.shape, "#ffe2b0", { w: 0, shine: 0.7 }); c.restore(); }
    }), { x, y, outline: opening });

    let wallInk: Ink | null = null;
    const photos = placePhotos(stage, () => hangPhotos()), hung = new Set<number>();
    panes.forEach((pane, i) => style(photos[i]?.button ?? null, { left: `${x + pane.x}px`, top: `${y + pane.y}px`, width: `${pane.w}px`, height: `${pane.h}px`, borderRadius: `${Math.min(pane.w, pane.h) * 0.12}px` }));
    const leads = (c: Ink, { x: px, y: py, shape }: (typeof panes)[number]) => { c.save(); c.translate(x + px, y + py); lead(c, shape, 5 * u); c.restore(); };
    /** A photo that arrives late takes its pane, which until then is plain glass. */
    const hangPhotos = () => {
      if (!wallInk?.canvas.isConnected) return;
      for (const [i, pane] of panes.entries()) {
        const image = photos[i]?.image;
        if (hung.has(i) || !canDraw(image)) continue;
        hung.add(i);
        new Window(pane.w, pane.h, (c) => within(c, pane.shape, () => {
          drawCover(c, image, 0, 0, pane.w, pane.h);
          // The edge of a pane is thicker and the light stays in it.
          c.strokeStyle = "rgba(36,10,30,.3)"; c.lineWidth = 9 * u; trace(c, pane.shape); c.stroke();
        }), { x: x + pane.x, y: y + pane.y, shine: 0.1 }).hang(wallInk);
        leads(wallInk, pane);
      }
    };
    const lights = panes.map((pane) => new Window(pane.w, pane.h, () => {}, { x: x + pane.x, y: y + pane.y, shade: 0.72, outline: pane.shape }));
    return paint(context, ground, {
      still(c) {
        wallInk = c;
        c.save(); c.translate(x, y); frame(c, opening, 6 * u, ground.pale); c.restore();
        around.hang(c); panes.forEach((pane) => leads(c, pane)); hangPhotos();
      },
      live(c, p) {
        around.dim(c, ease(p / 0.42) * 1.02, 0.5, 0);
        lights.forEach((light, i) => {
          const from = 0.22 + (0.56 * i) / Math.max(1, n - 1), t = part(p, from, from + 0.2);
          light.dim(c, ease(t) * 1.02, 0.5, 0);
          if (t <= 0 || t >= 1) return;
          // The sun, for the moment it is behind this pane.
          const shape: Shape = panes[i].shape;
          c.save(); c.translate(light.x, light.y); c.globalCompositeOperation = "lighter"; c.globalAlpha = Math.sin(t * Math.PI) * 0.2; c.fillStyle = "#ffa64d"; trace(c, shape); c.fill(); c.restore();
        });
      },
    });
  },
};
