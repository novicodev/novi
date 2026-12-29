import { capitalize } from "@/invitations/kit/scenes/facts";
import type { Scene } from "@/invitations/kit/scenes/stage";
import { drawGarment, OUTFITS } from "./garments";
import { groundOf, linkRow, paint, part, screenOf, stack } from "./layout";
import { arch, BODY, bounds, box, C, clamp, curve, disc, ease, fontOf, glass, lead, lerp, letters, mesh, mix, random, TAU, trace, wedge, widthOf, within, type Ink, type Point, type Shape } from "./material";
import { flower, leaf, rose, stem } from "./ornaments";
import { frame, isDark, Window } from "./window";

/* The sections an order may or may not have. The text is measured first and the glass takes the room that is left. */

/** A tall window with a bell and lilies; the sun rises behind it. */
export const ceremony: Scene = {
  screens: 1.7,
  mount(context) {
    const { facts, W, H } = context, { tall, u } = screenOf(context), ground = groundOf("ceremony", facts);
    const texts = stack(context, tall ? W * 0.83 : W * 0.36, [
      { key: "title", size: (tall ? 37 : 60) * u, color: ground.title, leading: 1.12 }, { key: "when", size: (tall ? 21 : 28) * u, color: ground.strong, leading: 1.28, before: 5 * u },
      { key: "place", size: (tall ? 21 : 28) * u, color: ground.title, leading: 1.24, height: 84 * u, min: 16 }, { key: "address", size: (tall ? 17 : 21) * u, family: BODY, color: ground.soft, leading: 1.38, before: 4 * u, height: 78 * u }, linkRow(ground, tall, u),
    ]), top = tall ? H * 0.965 - texts.height : (H - texts.height) / 2;
    texts.place(tall ? W * 0.085 : W * 0.07, top);
    const h = tall ? top - H * 0.035 - 28 * u : H * 0.86, w = tall ? Math.min(W * 0.8, h * 0.78) : Math.min(W * 0.4, h * 0.72), x = tall ? (W - w) / 2 : W * 0.72 - w / 2, y = tall ? H * 0.035 : H * 0.07, opening = arch(0, 0, w, h), k = Math.min(w / 300, h / 380);
    const window = new Window(w, h, (c) => within(c, opening, () => {
      const cx = w / 2, cy = h * 0.52, at = (a: number, b: number): Point => [cx + a * k, cy + b * k];
      for (let i = 0; i < 22; i++) for (const [inner, outer, one, other] of [[0, 0.42, "#fff0b8", "#ffd06a"], [0.42, 0.74, "#ffb35c", "#f58a6a"], [0.74, 1.3, "#e0608f", "#7a57b8"]] as const) glass(c, wedge(cx, cy, h * inner, h * outer, (i * TAU) / 22, ((i + 1) * TAU) / 22, 3), mix(i % 2 ? other : one, "#ffffff", 0.05 * (i % 3)), { w: 2.5 * k });
      const profile: Shape = [[0, -92], [13, -88], [22, -72], [32, -50], [40, -10], [48, 26], [66, 48]], half = (side: number) => curve(profile.map(([a, b]) => at(side * a, b)), 6), bell = [...half(1), ...half(-1).reverse()];
      stem(c, [at(0, -92), at(0, -190)], 5 * k, "#b98a3a"); glass(c, bell, "#f3a92e", { w: 4 * k });
      within(c, bell, () => glass(c, [at(-80, -26), at(0, -18), at(80, -26), at(80, 2), at(0, 10), at(-80, 2)], "#d6326f", { w: 3 * k }));
      lead(c, bell, 4 * k); glass(c, disc(...at(0, 58), 12 * k), "#ffe1a0", { w: 3 * k });
      rose(c, ...at(0, -106), 22 * k, { seed: 6, w: 2.4 * k }); leaf(c, ...at(16, -108), -0.35, 44 * k, 12 * k); leaf(c, ...at(-16, -108), Math.PI + 0.35, 44 * k, 12 * k, { color: C.lime });
      [[-0.42, 0.3, 3], [-0.24, 0.2, 5], [0.4, 0.31, 7], [0.22, 0.19, 9], [0, 0.13, 11]].forEach(([a, up, seed], i) => {
        const fx = cx + a * w, fy = h - up * h, odd = i % 2;
        stem(c, [[cx + a * w * 0.8, h + 9], [fx - 5 * k, h - up * h * 0.5], [fx, fy]], 4 * k); leaf(c, fx - 2 * k, h - up * h * 0.35, odd ? -0.6 : -2.5, 58 * k, 13 * k, { color: odd ? C.lime : C.leaf });
        flower(c, fx, fy, (i > 3 ? 27 : 33) * k, { inner: odd ? C.pink : "#ffd98a", outer: odd ? "#ffd3de" : C.milk, seed, turn: seed, w: 2.6 * k });
      });
    }), { x, y, shine: 0.24, outline: opening });
    return paint(context, ground, {
      still(c) { c.save(); c.translate(x, y); frame(c, opening, 7 * u, false); c.restore(); window.hang(c); },
      live: (c, p) => window.dim(c, ease(p / 0.85) * 1.02, 0.5, lerp(1.05, 0.5, p)),
    });
  },
};

/** A landscape of glass, and the bus that crosses it. */
export const transport: Scene = {
  screens: 2,
  mount(context) {
    const { facts, W, H } = context, { tall, u } = screenOf(context), ground = groundOf("transport", facts), body = { size: (tall ? 17 : 21) * u, family: BODY, color: ground.soft, leading: 1.38 };
    const texts = stack(context, tall ? W * 0.83 : W * 0.36, [
      { key: "title", size: (tall ? 33 : 54) * u, color: ground.title, leading: 1.14, height: 130 * u }, { key: "when", size: (tall ? 20 : 27) * u, color: ground.strong, before: 6 * u, height: 60 * u }, { key: "place", size: (tall ? 20 : 27) * u, color: ground.title, leading: 1.24, height: 80 * u, min: 16 },
      { key: "address", ...body, before: 4 * u, height: 74 * u }, { key: "text", ...body, before: 5 * u, height: H * (tall ? 0.36 : 0.4) }, linkRow(ground, tall, u),
    ]), top = tall ? H * 0.05 : (H - texts.height) / 2;
    texts.place(tall ? W * 0.085 : W * 0.07, top);
    const y = tall ? top + texts.height + 28 * u : H * 0.16, h = tall ? H * 0.965 - y : H * 0.68, w = tall ? W * 0.9 : W * 0.48, x = tall ? W * 0.05 : W * 0.47, k = Math.min(w / 350, h / 300), road = h * 0.86, opening = box(0, 0, w, h);
    const landscape = new Window(w, h, (c) => {
      mesh(c, { x: 0, y: 0, w, h: h * 0.72 }, 6, 4, (a, b, chance) => mix(mix("#6aa9dd", "#ffc57f", b), "#ffeeb8", clamp(1 - Math.hypot(a - 0.74, b - 0.55) * 3) + chance * 0.1), { seed: 8, line: 2.4 * u });
      glass(c, disc(w * 0.74, h * 0.36, 40 * k), "#ffd257", { w: 3 * u });
      const hills = (points: Shape, from: string, to: string, n: number) => {
        const ridge = curve(points.map(([a, b]) => [a * w, b * h]), 8), m = ridge.length - 1;
        for (let i = 0; i < n; i++) { const span = ridge.slice(Math.floor((m * i) / n), Math.floor((m * (i + 1)) / n) + 1); glass(c, [...span, [span[span.length - 1][0] + 12 * k, h], [span[0][0] + 12 * k, h]], mix(from, to, i / n), { w: 2.8 * u }); }
      };
      hills([[-0.05, 0.5], [0.2, 0.4], [0.45, 0.54], [0.7, 0.44], [1.05, 0.56]], "#7a63b8", "#4f86b8", 5); hills([[-0.05, 0.64], [0.25, 0.56], [0.55, 0.68], [0.8, 0.6], [1.05, 0.66]], "#2b7a55", "#86b84e", 6);
      glass(c, box(-4, road - 6 * k, w + 8, h - road + 6 * k + 4), "#5a3a63", { w: 3 * u, shine: 0.4 });
      for (let i = 0; i < 7; i++) { const a = (w * i) / 7, low = road + (h - road) * 0.58, high = road + (h - road) * 0.42; glass(c, [[a + 8 * k, high], [a + 34 * k, high], [a + 32 * k, low], [a + 6 * k, low]], "#ffdf9a", { w: 1.6 * u, streaks: false }); }
      stem(c, [[w * 0.93, road], [w * 0.925, road - 60 * k], [w * 0.93, road - 112 * k]], 4 * k); leaf(c, w * 0.927, road - 44 * k, -2.7, 36 * k, 10 * k); flower(c, w * 0.93, road - 116 * k, 26 * k, { seed: 4, w: 2.4 * k });
    }, { x, y, outline: opening });
    const length = 214 * k, height = 104 * k, scaled = (points: Shape): Shape => points.map(([a, b]) => [a * k, b * k]);
    const bus = new Window(length + 12, height + 12, (c) => {
      c.translate(6, 6);
      const shell = scaled([...curve([[10, 0], [160, 0], [190, 6], [204, 34]], 6), [212, 60], [212, 88], [0, 88], [0, 12]]);
      glass(c, shell, "#e23c74", { w: 3.4 * u }); within(c, shell, () => glass(c, scaled(box(-4, 54, 224, 12)), "#ffcf5c", { w: 2 * u, streaks: false }));
      for (let i = 0; i < 4; i++) glass(c, scaled(box(12 + i * 38, 12, 32, 34)), i % 2 ? "#bfe6f5" : "#ffeec2", { w: 2.4 * u });
      glass(c, scaled([[166, 12], [186, 14], [199, 46], [166, 46]]), "#bfe6f5", { w: 2.4 * u }); lead(c, shell, 3.4 * u);
    });
    const wheel = new Window(40 * k, 40 * k, (c) => {
      const m = 20 * k;
      glass(c, disc(m, m, 17 * k), "#4a2b52", { w: 3 * u });
      for (let i = 0; i < 6; i++) glass(c, wedge(m, m, 3 * k, 11 * k, (i * TAU) / 6, ((i + 1) * TAU) / 6, 3), i % 2 ? C.amber : C.milk, { w: 1.6 * u, streaks: false });
    });
    return paint(context, ground, {
      still(c) { c.save(); c.translate(x, y); frame(c, opening, 7 * u, ground.pale); c.restore(); landscape.hang(c); },
      live(c, p) {
        landscape.dim(c, ease(p / 0.5) * 1.02, 0.74, 0.36);
        const t = part(p, 0.18, 0.8), gone = 1 - (1 - t) ** 2, bx = lerp(-length * 1.1, w * 0.47 - length / 2, gone);
        c.save(); c.translate(x, y); within(c, opening, () => {
          if (!t) return;
          c.save(); c.translate(bx - 6, road - height + 4 * k - 6 + Math.sin(gone * 40) * 1.2 * (1 - t)); bus.draw(c, 1); c.restore();
          for (const at of [48, 164]) { c.save(); c.translate(bx + at * k, road - 14 * k); c.rotate(bx / (17 * k)); c.translate(-20 * k, -20 * k); wheel.draw(c, 1); c.restore(); }
        }); lead(c, opening, 7 * u); c.restore();
      },
    });
  },
};

/** One window for each outfit. */
export const dress: Scene = {
  screens: 1.7,
  mount(context) {
    const { facts, W, H, full } = context, { tall, u } = screenOf(context), ground = groundOf("dress", facts), outfits = OUTFITS[facts.dress!.code], n = outfits.length, reserved = new Set(facts.colors?.known.map(({ name }) => name));
    const end = stack(context, tall ? W * 0.83 : W * 0.34, [
      { key: "title", size: (tall ? 37 : 58) * u, color: ground.title, leading: 1.14, height: 140 * u }, { key: "text", size: (tall ? 17.5 : 22) * u, family: BODY, color: ground.soft, leading: 1.4, before: 6 * u, height: H * 0.3 },
    ]).place(tall ? W * 0.085 : W * 0.07, tall ? H * 0.055 : H * 0.3);
    const [left, right] = tall ? [W * 0.06, W * 0.94] : [W * 0.46, W * 0.95], gap = 16 * u, w = (right - left - gap * (n - 1)) / n, free = H * 0.88 - end - 30 * u, h = tall ? Math.min(free, w * 3.1) : H * 0.76, y = tall ? end + 30 * u + Math.max(0, free - h) * 0.45 : H * 0.08;
    const k = Math.min(w / 118, (h - 40 * u) / 262), opening = arch(0, 0, w, h, 0.42), windows = outfits.map((garment, i) => new Window(w, h, (c) => within(c, opening, () => drawGarment(c, garment, { w, h, k, u, reserved })), { x: left + i * (w + gap), y, outline: opening })), floor = y + h + 13 * u;
    const each = (c: Ink, draw: (window: Window, i: number) => void) => windows.forEach((window, i) => { c.save(); c.translate(window.x, window.y); draw(window, i); c.restore(); });
    return paint(context, ground, {
      still(c) { each(c, () => frame(c, opening, 6 * u, ground.pale)); windows.forEach((window) => window.hang(c)); each(c, () => lead(c, opening, 6 * u)); },
      live(c, p) {
        windows.forEach((window, i) => {
          const light = ease(part(p, i * 0.22, i * 0.22 + 0.5));
          // What comes through each window falls on the floor, longer or shorter with the sun.
          c.save(); c.beginPath(); c.rect(0, floor, W, full - floor); c.clip(); window.cast(c, (ground.pale ? 0.5 : 0.32) * light, [1, 0, lerp(0.9, 0.1, p), -0.55, window.x, floor + h * 0.55], ground.pale ? "source-over" : "lighter"); c.restore();
        });
        windows.forEach((window, i) => window.dim(c, ease(part(p, i * 0.22, i * 0.22 + 0.5)) * 1.02, 0.5, 0));
      },
    });
  },
};

/** Glass discs that hang and tint the wall behind them. */
export const colors: Scene = {
  screens: 1.7,
  mount(context) {
    const { facts, W, H } = context, { tall, u } = screenOf(context), ground = groundOf("colors", facts), { known } = facts.colors!, n = known.length;
    const texts = stack(context, tall ? W * 0.83 : W * 0.36, [
      { key: "title", size: (tall ? 34 : 56) * u, color: ground.title, leading: 1.14, height: 140 * u }, { key: "written", size: (tall ? 24 : 30) * u, color: ground.strong, before: 6 * u, height: 130 * u, min: 16 }, { key: "text", size: (tall ? 17.5 : 22) * u, family: BODY, color: ground.soft, leading: 1.4, before: 6 * u },
    ]), top = tall ? (n ? H * 0.95 - texts.height : H * 0.4) : (H - texts.height) / 2;
    texts.place(tall ? W * 0.085 : W * 0.07, top);
    const columns = Math.min(n, tall ? (n <= 2 ? 2 : n === 4 ? 2 : 3) : n > 4 ? Math.ceil(n / 2) : 4) || 1, rows = Math.ceil(n / columns) || 1, [left, right] = tall ? [W * 0.05, W * 0.95] : [W * 0.48, W * 0.96], cell = (right - left) / columns, height = (tall ? top - 16 * u : H * 0.92) / rows, r = Math.min(cell * 0.36, (height - 48 * u) * 0.42, 84 * u);
    /** Room around each disc for its shadow. */
    const edge = 18 * u;
    const discs = known.map(({ name, hex }, i) => {
      const row = Math.floor(i / columns), inRow = row === rows - 1 ? n - row * columns : columns, dim = isDark(hex) ? 0.35 : 1, deep = mix(hex, "#1a0a1e", 0.16), pale = mix(hex, "#ffffff", 0.22);
      return {
        name: capitalize(name), hex, x: (left + right) / 2 + ((i % columns) - (inRow - 1) / 2) * cell, y: height * row + height - r - 40 * u - (rows === 1 ? ((i % 2) * 46 + 18) * u : 0),
        window: new Window(2 * (r + edge), 2 * (r + edge), (c) => {
          c.translate(edge, edge);
          c.save(); c.shadowColor = "rgba(70,30,40,.4)"; c.shadowBlur = 10 * u; c.shadowOffsetY = 7 * u; c.fillStyle = C.lead; trace(c, disc(r, r, r * 0.97)); c.fill(); c.restore();
          for (let j = 0; j < 8; j++) glass(c, wedge(r, r, r * 0.62, r * 0.97, (j * TAU) / 8, ((j + 1) * TAU) / 8, 5), j % 2 ? hex : pale, { w: 2.6 * u, shine: 0.7 * dim });
          const inside = 5 + (i % 3);
          for (let j = 0; j < inside; j++) glass(c, wedge(r, r, 0, r * 0.62, (j * TAU) / inside + i, ((j + 1) * TAU) / inside + i, 5), j % 2 ? deep : hex, { w: 2.6 * u, shine: 0.7 * dim });
          glass(c, disc(r, r, r * 0.2, 24), pale, { w: 2.4 * u, shine: 0.8 * dim }); lead(c, disc(r, r, r * 0.97), 4.5 * u);
        }, { shade: 0.55, shine: 0.16, outline: disc(r + edge, r + edge, r * 0.97) }),
      };
    });
    /** A second row hangs from the discs above it, not across their names. */
    const cords = discs.map(({ x }, i) => { const above = discs.slice(0, Math.floor(i / columns) * columns).filter((disc) => Math.abs(disc.x - x) < r * 1.2).at(-1); return above ? above.y + r + 34 * u : -4; });
    return paint(context, ground, { live(c, p) {
      discs.forEach(({ hex, x, y, window }, i) => {
        const t = ease(part(p, i * 0.05, i * 0.05 + 0.4)), drop = lerp(-2 * r, y, t), sway = Math.sin(p * 11 + i * 1.3) * 0.1 * (1.25 - p), dx = Math.sin(sway) * -drop, hx = x + dx * 0.4 + lerp(56, 14, p) * u, hy = drop + 24 * u;
        const halo = c.createRadialGradient(hx, hy, r * 0.2, hx, hy, r * 1.5); halo.addColorStop(0, hex); halo.addColorStop(0.6, mix(hex, C.plaster, 0.35)); halo.addColorStop(1, "rgba(234,217,198,0)");
        c.save(); c.globalAlpha = 0.5 * t; c.fillStyle = halo; c.beginPath(); c.ellipse(hx, hy, r * 1.5, r * 1.35, 0.3, 0, TAU); c.fill(); c.restore();
        c.strokeStyle = "#5a4450"; c.lineWidth = 1.6 * u; c.beginPath(); c.moveTo(x, Math.min(cords[i], drop - r)); c.lineTo(x + dx * 0.6, drop - r * 0.95); c.stroke();
        c.save(); c.translate(x + dx * 0.6, drop); c.rotate(-sway * 1.6); c.translate(-r - edge, -r - edge); window.draw(c, part(p, 0.1 + i * 0.05, 0.5 + i * 0.05) * 1.02, 0.5, 0); c.restore();
      });
      c.textAlign = "center"; c.fillStyle = ground.title;
      discs.forEach(({ name, x, y }, i) => { c.globalAlpha = ease(part(p, i * 0.05 + 0.3, i * 0.05 + 0.45)); const size = Math.min((tall ? 18 : 21) * u, (cell * 0.96) / widthOf(name, 1)); c.font = fontOf(size); c.fillText(name, x, y + r + 26 * u); });
      c.globalAlpha = 1;
    } });
  },
};

/** The pieces come loose and build the gift: an envelope for money, a box for anything else. */
export const gifts: Scene = {
  screens: 2.3,
  mount(context) {
    const { facts, W, H, full } = context, { tall, u } = screenOf(context), ground = groundOf("gifts", facts), envelope = facts.gifts!.mode === "cash_envelopes" || facts.gifts!.mode === "transfer";
    const texts = stack(context, tall ? W * 0.83 : W * 0.36, [
      { key: "title", size: (tall ? 38 : 60) * u, color: ground.title, leading: 1.12, height: 150 * u }, { key: "text", size: (tall ? 17.5 : 22) * u, family: BODY, color: ground.soft, leading: 1.42, before: 9 * u, height: H * 0.5 },
    ]), top = tall ? H * 0.955 - texts.height : (H - texts.height) / 2;
    texts.place(tall ? W * 0.085 : W * 0.07, top);
    const room = tall ? top - 16 * u : H, cx = tall ? W / 2 : W * 0.71, cy = tall ? room * 0.56 : H * 0.52, w = Math.min(tall ? W * 0.78 : W * 0.4, room * (envelope ? 0.84 : 0.6)), h = envelope ? w * 0.64 : w * 0.92, at = (a: number, b: number): Point => [cx - w / 2 + a * w, cy - h / 2 + b * h];
    const pieces: Array<[Shape, string]> = envelope
      ? [[[at(0, 0), at(0.5, 0.54), at(0.36, 0.62), at(0, 1)], "#ffd9a8"], [[at(1, 0), at(1, 1), at(0.64, 0.62), at(0.5, 0.54)], "#ffc38d"], [[at(0, 1), at(0.36, 0.62), at(0.5, 0.54), at(0.5, 1)], "#ffe9c6"], [[at(1, 1), at(0.5, 1), at(0.5, 0.54), at(0.64, 0.62)], "#ffdca6"], [[at(0, 0), at(0.33, 0), at(0.5, 0.54)], "#ff9db9"], [[at(0.33, 0), at(0.67, 0), at(0.5, 0.54)], "#ffc2d2"], [[at(0.67, 0), at(1, 0), at(0.5, 0.54)], "#ff9db9"]]
      : giftBox(at, w);
    const loose = pieces.map(([shape, color]) => { const area = bounds(shape); return { ...area, window: new Window(area.w + 12, area.h + 12, (c) => { c.translate(6 - area.x, 6 - area.y); glass(c, shape, color, { w: 3.6 * u }); }, { outline: shape.map(([a, b]) => [a + 6 - area.x, b + 6 - area.y]) }) }; });
    const next = random(31), flights = pieces.map(() => ({ x: (next() - 0.5) * W * 1.5, y: -H * (0.3 + next() * 0.7), turn: (next() - 0.5) * 5, wait: next() * 0.22 }));
    const falling = facts.gifts!.mode !== "cash_envelopes" ? [] : ([[0.12, 0.12, -0.3, "#8fd0ee", "#c9ebf8"], [0.84, 0.08, 0.25, "#d6b4f0", "#efdcfb"], [0.3, 0.22, 0.15, "#ffd27a", "#fff0c8"], [0.7, 0.2, -0.2, "#a5dcc3", "#dff5ea"], [0.06, 0.36, 0.3, "#ffb39a", "#ffdccc"], [0.93, 0.32, -0.25, "#ffd27a", "#fff0c8"]] as const).map(([x, y, turn, front, flap]) => ({ x, y, turn, window: new Window(64 * u, 46 * u, (c) => {
      c.translate(2 * u, 3 * u); glass(c, box(0, 0, 60 * u, 40 * u), front, { w: 2.4 * u }); glass(c, [[0, 0], [60 * u, 0], [30 * u, 23 * u]], flap, { w: 2.4 * u });
    }, { outline: box(2 * u, 3 * u, 60 * u, 40 * u) }) }));
    return paint(context, ground, { live(c, p) {
      falling.forEach(({ x, y, turn, window }, i) => {
        const t = part(p, i * 0.05, i * 0.05 + 0.5);
        c.save(); c.translate((tall ? 0 : W * 0.46) + x * (tall ? W : W * 0.52), lerp(-80 * u, y * room, 1 - (1 - t) ** 3) + Math.sin(p * 6 + i) * 6 * u); c.rotate(turn + (1 - t) * 1.2); c.translate(-32 * u, -23 * u); window.draw(c, t * 1.02, 0, 0); c.restore();
      });
      loose.forEach(({ x, y, w: width, h: height, window }, i) => {
        const { x: fx, y: fy, turn, wait } = flights[i], t = part(p, 0.1 + wait, 0.56 + wait), away = (1 - t) ** 3;
        c.save(); c.translate(x + width / 2 + fx * away, y + height / 2 + fy * away); c.rotate(turn * away); c.translate(-width / 2 - 6, -height / 2 - 6); window.draw(c, part(p, 0.72 + i * 0.008, 0.88 + i * 0.008) * 0.74 + 0.3 * t, 0.5, 0); c.restore();
      });
      const seal = part(p, 0.86, 1);
      if (!seal) return;
      if (envelope) { c.save(); c.globalAlpha = seal; c.translate(...at(0.5, 0.56)); c.scale(1.5 - 0.5 * seal, 1.5 - 0.5 * seal); rose(c, 0, 0, w * 0.095, { seed: 4, w: 2.6 * u }); c.restore(); }
      const warm = c.createRadialGradient(cx, cy, 0, cx, cy, w * 0.9); warm.addColorStop(0, `rgba(255,190,120,${0.2 * seal})`); warm.addColorStop(1, "rgba(255,160,90,0)");
      c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = warm; c.fillRect(0, 0, W, tall ? room : full); c.restore();
    } });
  },
};
function giftBox(at: (a: number, b: number) => Point, w: number): Array<[Shape, string]> {
  const part = (x0: number, y0: number, x1: number, y1: number): Shape => [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)], loop = (side: number, points: Shape) => curve(points.map(([a, b]) => at(0.5 + side * a, b)), 6, true);
  const outer: Shape = [[0, 0.11], [0.1, -0.12], [0.3, -0.22], [0.42, -0.1], [0.3, 0.06], [0.12, 0.1]], inner: Shape = [[0.05, 0.06], [0.16, -0.08], [0.29, -0.12], [0.31, -0.05], [0.2, 0.03]];
  return [
    [part(0.04, 0.28, 0.42, 0.64), "#7bb8e6"], [part(0.58, 0.28, 0.96, 0.64), "#4c8fd0"], [part(0.04, 0.64, 0.42, 1), "#4c8fd0"], [part(0.58, 0.64, 0.96, 1), "#7bb8e6"], [part(0.42, 0.28, 0.58, 0.64), C.pink], [part(0.42, 0.64, 0.58, 1), C.fuchsia],
    [part(-0.01, 0.12, 0.42, 0.28), "#a7d4f0"], [part(0.58, 0.12, 1.01, 0.28), "#a7d4f0"], [part(0.42, 0.12, 0.58, 0.28), "#ff9dbd"], [loop(-1, outer), C.fuchsia], [loop(1, outer), C.fuchsia], [loop(-1, inner), "#ff9dbd"], [loop(1, inner), "#ff9dbd"], [disc(...at(0.5, 0.06), w * 0.06, 24), C.amber],
  ];
}

/** A patch of sun on the wall, as large as the text. */
export const note: Scene = {
  screens: 1.2,
  mount(context) {
    const { facts, W, H, full } = context, { tall, u } = screenOf(context), ground = groundOf("note", facts), w = tall ? W * 0.86 : W * 0.5, x = (W - w) / 2, pad = (tall ? 24 : 34) * u;
    const texts = stack(context, w - 2 * pad, [
      { key: "title", size: (tall ? 28 : 40) * u, color: ground.title, leading: 1.18, height: 80 * u }, { key: "text", size: (tall ? 17.5 : 22) * u, family: BODY, color: "#5c3447", leading: 1.45, before: 10 * u, height: H * 0.66 },
    ]), h = texts.height + pad * 2, y = (H - h) * 0.45, r = tall ? W * 0.46 : H * 0.36;
    texts.place(x + pad, y + pad);
    const window = new Window(2 * r, 2 * r, (c) => { c.translate(r * 0.12, r * 0.12); c.scale(0.88, 0.88); within(c, disc(r, r, r), () => { mesh(c, { x: 0, y: 0, w: 2 * r, h: 2 * r }, 3, 3, (_, v, chance) => mix(mix("#7cc0e6", "#ffcf7a", v), "#fff4d2", chance * 0.28), { seed: 5 }); flower(c, r, r, r * 0.8, { seed: 4, w: 6 }); }); });
        // The patch is painted once with its glow, and only leans.
    const left = x - 8 * u, top = y - 14 * u, wide = w + 16 * u, high = h + 28 * u, halo = 40 * u, patch = new Window(wide + 2 * halo, high + 2 * halo, (c) => {
      const band = [C.pink, C.amber, C.sky, C.mauve, C.lime, C.coral];
      c.translate(halo, halo); c.save(); c.shadowColor = "rgba(255,236,190,.9)"; c.shadowBlur = 24 * u; c.fillStyle = "#fff1d6"; c.fillRect(0, 0, wide, high); c.restore(); c.globalAlpha = 0.8;
      band.forEach((color, i) => { const a = (wide * i) / 6 + 1.5 * u, b = wide / 6 - 3 * u; c.fillStyle = color; c.fillRect(a, 0, b, 10 * u); c.fillStyle = band[(i + 3) % 6]; c.fillRect(a, high - 10 * u, b, 10 * u); });
    }, { x: left - halo, y: top - halo, shine: 0 });
    return paint(context, ground, { still(c) { c.fillStyle = "rgba(96,66,92,.36)"; c.fillRect(0, 0, W, full); }, live(c, p) {
      const light = ease(p * 1.5), slant = lerp(-0.16, 0.05, p);
      window.cast(c, 0.5 * light, [1, 0.1, 0.3, 0.9, W * lerp(0.05, 0.3, p), full * lerp(-0.12, -0.04, p)]); window.cast(c, 0.42 * light, [0.8, 0.1, 0.3, 0.7, W * lerp(-0.4, -0.22, p), Math.min(y + h + 26 * u, full - r)]);
      c.save(); c.translate(W / 2, y + h / 2); c.transform(1, 0, slant, 1, 0, 0); c.translate(-W / 2, -y - h / 2); c.globalAlpha = 0.25 + 0.75 * ease(p * 1.8); patch.draw(c, 1); c.restore();
    } });
  },
};

/** The guest's name is cut in glass, and the flowers light up when the answer is yes. */
export const rsvp: Scene = {
  screens: 1,
  mount(context) {
    const { facts, W, H, full, stage, still, style, text, signature } = context, { tall, u } = screenOf(context), ground = groundOf("rsvp", facts), low = full, cx = W / 2, garland = tall ? W : W * 0.62, k = tall ? u : u * 1.25;
    const title = facts.rsvp ? "¿Vienes?" : "Te espero", size = Math.min((tall ? W * 0.72 : W * 0.34) / widthOf(title, 1), H * 0.14), titleY = H * (tall ? 0.19 : 0.2);
    // The question is always lit, even before anyone answers.
    const question = new Window(W, size * 1.7, (c) => { letters(c, title, cx - widthOf(title, size) / 2, size * 1.2, size, { seed: 3, w: size * 0.045 }); }, { y: titleY - size * 1.2 });
    const window = new Window(W, full, (c) => {
      for (const side of [-1, 1]) {
        const x = (a: number) => cx + side * garland * a, right = side > 0, turn = (one: number, other: number) => (right ? one : other);
        stem(c, [[x(0.53), H * 0.24], [x(0.47), H * 0.14], [x(0.3), H * 0.045], [x(0.1), H * 0.03]], 4 * k); leaf(c, x(0.42), H * 0.098, turn(2.3, 0.85), 40 * k, 11 * k); leaf(c, x(0.2), H * 0.035, turn(1.9, 1.25), 40 * k, 11 * k, { color: C.lime });
        flower(c, x(0.47), H * 0.155, 28 * k, { seed: 4 + side, turn: side }); rose(c, x(0.35), H * 0.07, 25 * k, { seed: 5 + side }); flower(c, x(0.12), H * 0.03, 21 * k, { n: 5, inner: C.amber, outer: C.milk, seed: 8 + side });
        stem(c, [[x(0.52), low * 0.85], [x(0.42), low * 0.92], [x(0.24), low * 0.955], [x(0), low * 0.965]], 4 * k); leaf(c, x(0.4), low * 0.92, turn(-2.3, -0.85), 52 * k, 14 * k); leaf(c, x(0.16), low * 0.96, turn(-1.9, -1.25), 44 * k, 12 * k, { color: C.lime });
        flower(c, x(0.45), low * 0.885, 36 * k, { inner: C.coral, outer: "#ffc9a0", seed: 6 + side, turn: side }); rose(c, x(0.28), low * 0.95, 28 * k, { seed: 3 + side });
      }
      flower(c, cx, low * 0.962, 34 * k, { n: 7, seed: 12 });
    }, { shine: 0.32 });
    const wide = tall ? W * 0.82 : W * 0.3, x = (W - wide) / 2, field = text("field"), small = { size: Math.max(14.5, (tall ? 17 : 21) * u), family: BODY, color: ground.soft, align: "center" as const };
    stack(context, W * 0.86, [{ key: "deadline", ...small }, { key: "status", ...small, before: 2 * u, height: 60 * u }]).place(W * 0.07, titleY + size * 0.3);
    const nameY = H * (tall ? 0.45 : 0.47), top = H * (tall ? 0.51 : 0.56), high = Math.max(48, Math.min(54 * u, H * 0.08)), button = { w: wide, h: high };
    const end = stack(context, wide, [
      { key: "field", size: 18 * u, family: BODY, color: C.cream, button: { ...button, background: "rgba(255,255,255,.1)" } }, { key: "yes", size: 18 * u, family: BODY, color: ground.onButton, before: 11 * u, button: { ...button, background: ground.button } }, { key: "no", size: 17 * u, family: BODY, color: C.cream, before: 11 * u, button: { ...button, background: "transparent" } },
    ]).place(x, top);
    const alone = !field;
    // Between the texts and the flower in the middle of the garland.
    const signed = signature ? low * 0.962 - 34 * k - 44 : low;
    style(signature, { bottom: `${low - signed - 44}px` });
    if (text("novi")) style(text("novi"), { position: "absolute", left: `${(W - Math.min(W * 0.86, 520)) / 2}px`, width: `${Math.min(W * 0.86, 520)}px`, top: `${H * 0.29}px`, maxHeight: `${H * 0.54}px`, overflowY: "auto" });
    const foot = text("novi") ? H * 0.8 - 60 * u : alone ? H * 0.45 : end + 14 * u;
    stack(context, W * 0.8, [{ key: "footer", ...small, color: "#ffd98f", height: Math.min(74 * u, Math.max(24, signed - foot)) }]).place(W * 0.1, foot);

    let guest = facts.rsvp === "whatsapp" ? facts.guest : "", lit = facts.rsvp === "whatsapp" || facts.noviScene ? 0 : 1, goal = lit, progress = 0, last = 0;
    const drawName = (c: Ink) => {
      if (!guest) return;
      const letter = Math.min((W * (tall ? 0.82 : 0.4)) / widthOf(guest, 1), (tall ? 66 : 84) * u);
      letters(c, guest, cx - widthOf(guest, letter) / 2, nameY + letter * 0.1, letter, { colors: [C.milk, "#ffcf80", C.pink], w: Math.max(1.5, letter * 0.05) });
    };
    const view = paint(context, ground, { live(c) {
      window.draw(c, lit * 1.02, 0.5, 0.45); question.draw(c, ease(progress * 2) * 1.02);
      drawName(c);
    } });
    const glow = (now: number) => {
      if (!stage.isConnected || !stage.querySelector("canvas")) return;
      lit = goal ? Math.min(1, lit + (last ? now - last : 0) / 1600) : 0; last = now; view.redraw();
      if (lit !== goal) requestAnimationFrame(glow); else last = 0;
    };
    if (field) (field as HTMLInputElement).oninput = () => { guest = (field as HTMLInputElement).value.trim().replace(/\s+/g, " "); view.redraw(); };
    return {
      advance(p) { progress = still ? 1 : p; view.advance(p); },
      // Kept by Novi, the name is already written in the answer over the glass.
      reply({ name, coming, settled }) { guest = facts.rsvp === "novi" ? "" : name; goal = coming ? 1 : 0; if (still || settled) { lit = goal; view.redraw(); } else requestAnimationFrame(glow); },
    };
  },
};
