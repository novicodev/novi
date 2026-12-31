import type { Scene } from "@/invitations/kit/scenes/stage";
import { capitalize } from "@/invitations/kit/scenes/facts";
import { flower, leaf, petal, rose, stem, wisteria } from "./ornaments";
import { groundOf, linkRow, litPieces, paint, part, screenOf, splitName, stack } from "./layout";
import { arch, BODY, bounds, box, C, clamp, curve, disc, ease, fontOf, glass, lead, lerp, letters, mesh, mix, random, TAU, trace, wedge, widthOf, within, type Ink, type Point, type Shape } from "./material";
import { frame, photoColors, Window } from "./window";

/** The photograph is the center of the window; flowers, wisteria and the name are cut around it. */
export const cover: Scene = {
  opening: 4600,
  mount(context) {
    const { facts, W, H, full, photo, style } = context, { tall, u } = screenOf(context), ground = groundOf("cover", facts);
    const name = splitName(facts.name, { width: tall ? W * 0.88 : W * 0.4, max: tall ? H * 0.17 : H * 0.24, height: tall ? H * 0.24 : H * 0.5 }), { size } = name, leading = size * 0.95, lines = name.text.length;
    const h = full, k = tall ? u : h / 800, wide = tall ? W : W * 0.52, left = W - wide, base = tall ? H - (!facts.greeting ? 92 : facts.greeting.length > 26 ? 148 : 126) * u : H * 0.56 + ((lines - 1) * leading) / 2, first = base - (lines - 1) * leading;
    const P = (a: number, b: number): Point => [left + a * wide, b * h];

    const picture = (c: Ink) => {
      if (photo?.naturalWidth) {
        const scale = Math.max(wide / photo.naturalWidth, h / photo.naturalHeight), w = photo.naturalWidth * scale, tallness = photo.naturalHeight * scale, focus = { top: 0, center: 0.3, bottom: 1 }[facts.focus];
        c.drawImage(photo, left + (wide - w) / 2, (h - tallness) * focus, w, tallness);
      } else mesh(c, { x: left, y: 0, w: wide, h }, 5, 9, (a, b, chance) => mix(mix("#143a5c", "#3c8c78", b), "#f7d08a", Math.max(0, 0.9 - Math.hypot(a - 0.55, b - 0.42) * 1.7) * 0.9 + chance * 0.1), { seed: 4 });
    };
    const sky = (c: Ink) => {
      const colors = photoColors(photo), edge = curve([P(-0.02, 0.3), P(0.1, 0.17), P(0.3, 0.1), P(0.55, 0.085), P(0.8, 0.1), P(1.02, 0.17)], 6), cuts = [0, 5, 9, 14, 19, 24, edge.length - 1];
      for (let i = 0; i < cuts.length - 1; i++) {
        const span = edge.slice(cuts[i], cuts[i + 1] + 1), shape: Shape = [...span, [span[span.length - 1][0] + (i - 2) * 6 * k, -4], [span[0][0] + (i - 3) * 6 * k, -4]];
        c.save(); c.globalAlpha = 0.62; within(c, shape, () => glass(c, shape, colors[i % 3], { w: 0 })); c.restore();
        lead(c, shape, 3 * k);
      }
      // Two leads cross the picture without touching the person.
      lead(c, curve([P(-0.02, 0.52), P(0.2, 0.47), P(0.34, 0.3), P(0.4, 0.09)]), 2.6 * k, true);
      lead(c, curve([P(1.02, 0.36), P(0.9, 0.28), P(0.84, 0.1)]), 2.6 * k, true);
    };
    const branch = (c: Ink) => {
      stem(c, [P(0.02, 1.02), P(0.1, 0.8), P(0.02, 0.62), P(0.1, 0.42), P(0.05, 0.26), P(0.2, 0.12)], 5 * k);
      stem(c, [P(0.05, 0.26), P(0, 0.16), P(0.08, 0.04)], 4 * k); stem(c, [P(0.2, 0.12), P(0.42, 0.06), P(0.66, 0.055)], 4 * k);
      for (const [a, b, angle, length, color] of [[0.06, 0.4, 0.1, 74, C.leaf], [0.05, 0.52, 0.5, 66, C.lime], [0.07, 0.67, -0.35, 70, C.leaf], [0.3, 0.09, 0.7, 62, C.leaf], [0.48, 0.06, 0.9, 56, C.lime], [0.03, 0.22, 2.2, 50, C.leaf], [0.12, 0.2, 0.25, 58, C.leaf]] as const) leaf(c, ...P(a, b), angle, length * k, length * 0.24 * k, { color, w: 2.6 * k });
      wisteria(c, ...P(0.8, 0.035), 116 * k, 36 * k, { seed: 2, w: 1.9 * k }); wisteria(c, ...P(0.94, 0.02), 82 * k, 29 * k, { seed: 5, color: "#8a63c9", w: 1.8 * k }); wisteria(c, ...P(0.66, 0.02), 70 * k, 25 * k, { seed: 7, color: "#b48be0", w: 1.7 * k });
      flower(c, ...P(0.16, 0.115), 47 * k, { seed: 3, turn: 0.3, w: 2.9 * k }); flower(c, ...P(0.045, 0.335), 43 * k, { n: 5, inner: C.coral, outer: "#ffc9a0", seed: 5, turn: 0.6, w: 2.8 * k });
      rose(c, ...P(0.075, 0.595), 38 * k, { seed: 4, w: 2.8 * k }); flower(c, ...P(0.42, 0.045), 29 * k, { n: 5, inner: C.amber, outer: C.milk, seed: 8, w: 2.4 * k });
    };
    /** Deep glass under the name, down to the edge of the screen. */
    const pedestal = (c: Ink) => {
      const top = first - size * (lines > 1 ? 1.12 : 0.62), edge = curve([[-6, top + 30 * k], [W * 0.25, top - 4 * k], [W * 0.55, top + 16 * k], [W * 0.8, top - 8 * k], [W + 6, top + 12 * k]], 8), n = edge.length - 1;
      ["#3a1440", "#5b1a4c", "#421b55", "#6a1f4d", "#33174a"].forEach((color, i) => {
        const span = edge.slice(Math.floor((n * i) / 5), Math.floor((n * (i + 1)) / 5) + 1);
        glass(c, [...span, [span[span.length - 1][0] + (i % 2 ? 14 : -10) * k, h + 4], [span[0][0] + (i % 2 ? -10 : 14) * k, h + 4]], color, { w: 3 * k, shine: 0.5 });
      });
      leaf(c, W * 0.93, top + 12 * k, -2.6, 60 * k, 14 * k, { w: 2.6 * k }); flower(c, W * 0.95, top + 2 * k, 38 * k, { outer: "#ffb3c4", seed: 11, w: 2.8 * k });
    };
    const sign = (c: Ink) => name.text.forEach((line, i) => letters(c, line, tall ? (W - widthOf(line, size)) / 2 : W * 0.055, first + i * leading, size, { seed: i + 2, colors: lines > 1 ? [C.milk, "#ffdf9f", "#ffc4d3"] : undefined }));
    const window = new Window(W, h, (c) => {
      c.save(); c.beginPath(); c.rect(left, 0, wide, h); c.clip(); picture(c); sky(c); branch(c); if (tall) pedestal(c); c.restore();
      if (!tall) lead(c, [[left, -9], [left, h + 9]], 9 * k, true);
      if (tall) sign(c);
    }, { shine: 0.3, outline: box(left, 0, wide, h) });
    // On a wide screen the name hangs on the wall, beside the window.
    const beside = tall ? null : new Window(left, h, sign);
    style(photo, { visibility: "hidden", position: "absolute" });
    const width = tall ? W * 0.9 : W * 0.4, x = tall ? W * 0.05 : W * 0.058, align = tall ? "center" : "left";
    stack(context, width, [
      { key: "kicker", size: (tall ? 24 : 34) * u, color: C.cream, leading: 1.25, align },
      { key: "date", size: Math.max(14.5, (tall ? 15.5 : 20) * u), family: BODY, color: "#f3d9c4", before: (tall ? 2 : 8) * u, align },
      { key: "guest", size: (tall ? 23 : 32) * u, color: "#ffd98f", leading: 1.2, before: (tall ? 6 : 14) * u, height: (tall ? 52 : 82) * u, align },
    ]).place(x, base + (tall ? 18 : 34) * u);
    return paint(context, ground, { still: (c) => window.hang(c), live(c, p) { const light = ease(p) * 1.02; window.dim(c, light, tall ? 0.72 : 0.82, 0.22); beside?.draw(c, light, 0.9, 0.3); } });
  },
};

const medallion = (r: number, sky: string, flowerOf: (c: Ink) => void) => new Window(2 * r, 2 * r, (c) => {
  c.translate(r * 0.12, r * 0.12); c.scale(0.88, 0.88);
  within(c, disc(r, r, r), () => { mesh(c, { x: 0, y: 0, w: 2 * r, h: 2 * r }, 4, 4, (_, v, chance) => mix(mix(sky, "#ffcf7a", v), "#fff4d2", chance * 0.28), { seed: 3 }); flowerOf(c); });
});

/** The light of a window that is not seen crosses the wall while you read. */
export const message: Scene = {
  screens: 1.3,
  mount(context) {
    const { facts, W, H, full } = context, { tall, u } = screenOf(context), ground = groundOf("message", facts), r = tall ? W * 0.42 : H * 0.36, k = tall ? 1 : 1.15;
    const end = stack(context, tall ? W * 0.8 : W * 0.5, [
      { key: "text", size: (tall ? 34 : 50) * u, color: ground.title, leading: 1.24, height: H * 0.62, min: 15 },
      { key: "hosts", size: (tall ? 17 : 21) * u, family: BODY, color: ground.soft, leading: 1.4, before: 20 * u, height: 90 * u },
    ]).place(tall ? W * 0.1 : W * 0.12, tall ? H * 0.11 : H * 0.2);
    const window = medallion(r, "#5fb0dc", (c) => {
      flower(c, r, r, r * 0.74, { n: 7, seed: 2, w: 5 });
      for (let i = 0; i < 7; i++) { const a = (i * TAU) / 7 + 0.45; leaf(c, r + Math.cos(a) * r * 0.55, r + Math.sin(a) * r * 0.55, a, r * 0.42, r * 0.13, { w: 4 }); }
    });
    return paint(context, ground, { still(c) { c.fillStyle = "rgba(150,120,150,.22)"; c.fillRect(0, 0, W, full); }, live: (c, p) => {
      const y = tall ? lerp(full * 0.72, Math.max(full * 0.54, end - 30 * u), p) : lerp(H * 0.62, H * 0.44, p), x = lerp(W * (tall ? -0.35 : 0.35), W * (tall ? 0.16 : 0.56), p), at: [number, number, number, number, number, number] = [k * 1.15, 0.12, 0.34, k * (tall ? 0.98 : 1.1), x, y];
      window.cast(c, 0.2 + 0.5 * ease(p * 1.6), at); window.cast(c, 0.35 * p, at, "overlay");
    } });
  },
};

/** A rose window with the days inside and one more piece lit every second. */
export const countdown: Scene = {
  screens: 1.7,
  mount(context) {
    const { facts, W, H } = context, { tall, u } = screenOf(context), ground = groundOf("countdown", facts), r = tall ? Math.min(W * 0.455, H * 0.27) : H * 0.42, cx = tall ? W / 2 : W * 0.32, cy = tall ? H * 0.46 : H * 0.5;
    const align = tall ? "center" : "left";
    stack(context, tall ? W * 0.86 : W * 0.38, [{ key: "title", size: (tall ? 29 : 46) * u, color: ground.title, leading: 1.2, align }]).place(tall ? W * 0.07 : W * 0.585, tall ? H * 0.055 : H * 0.24);
    const pieces = Array.from({ length: 60 }, (_, i) => wedge(r, r, r * 0.8, r * 0.97, (i * TAU) / 60 - TAU / 4, ((i + 1) * TAU) / 60 - TAU / 4, 3)), rim = [C.amber, C.coral, C.pink, C.mauve, C.sky, C.teal];
    const windowFor = (days: number) => new Window(2 * r, 2 * r, (c) => {
      glass(c, disc(r, r, r * 0.99), "#2a1838", { w: 5 * u });
      pieces.forEach((shape, i) => { const { x, y } = bounds(shape), band = Math.floor(i / 10); glass(c, shape, mix(rim[band], rim[(band + 1) % 6], (i % 10) / 10), { w: 2.2 * u, streaks: false, area: { x, y, w: r * 0.16, h: r * 0.16 } }); });
      for (let i = 0; i < 12; i++) glass(c, wedge(r, r, r * 0.52, r * 0.79, (i * TAU) / 12, ((i + 1) * TAU) / 12), i % 2 ? "#2b6f8f" : "#3d4f9a", { w: 3 * u });
      for (let i = 0; i < 12; i++) { const a = ((i + 0.5) * TAU) / 12; glass(c, petal(r + Math.cos(a) * r * 0.46, r + Math.sin(a) * r * 0.46, a, r * 0.32, r * 0.1), i % 3 ? C.pink : "#ffd9a0", { w: 2.6 * u }); }
      glass(c, disc(r, r, r * 0.53), "#ffe7b8", { w: 5 * u });
      const label = String(days), size = Math.min(r * 0.62, (r * 0.82) / widthOf(label, 1));
      letters(c, label, r - widthOf(label, size) / 2, r + size * 0.22, size, { colors: [C.fuchsia, "#a02468", "#6b2a86"], w: size * 0.05 });
      c.fillStyle = "#6b2a5a"; c.textAlign = "center"; c.font = fontOf(Math.max(14, r * 0.125), BODY); c.fillText(days === 1 ? "día" : "días", r, r * 1.37);
    }, { x: cx - r, y: cy - r, shine: 0.26, outline: disc(r, r, r * 0.99) });
    const y = tall ? Math.min(H * 0.86, cy + r + 74 * u) : H * 0.6, columns = (tall ? [0.2, 0.5, 0.8] : [0.64, 0.76, 0.88]).map((a) => a * W);
    let window: Window | null = null, days = -1, clock = { hours: 0, minutes: 0, seconds: 0 };
    const view = paint(context, ground, { live: (c, p) => {
      if (!window) return;
      const light = ease(p * 1.35), lit = litPieces(clock.seconds);
      window.draw(c, light * 1.02);
      if (light > 0.5) window.turnOff(c, pieces.slice(lit));
      if (light > 0.5) { c.save(); c.translate(window.x, window.y); c.globalAlpha = 0.55; c.globalCompositeOperation = "lighter"; c.fillStyle = "#fff6d8"; trace(c, pieces[lit - 1]); c.fill(); c.restore(); }
      c.save(); c.textAlign = "center"; c.globalAlpha = part(p, 0.2, 0.5);
      ([["hours", "horas", C.amber], ["minutes", "minutos", C.pink], ["seconds", "segundos", C.sky]] as const).forEach(([unit, label, color], i) => {
        c.fillStyle = color; c.font = fontOf((tall ? 46 : 66) * u); c.fillText(String(clock[unit]).padStart(2, "0"), columns[i], y + (tall ? 18 : 26) * u);
        c.fillStyle = ground.soft; c.font = fontOf((tall ? 15.5 : 19) * u, BODY); c.fillText(label, columns[i], y + (tall ? 44 : 62) * u);
      });
      c.restore();
    } });
    return { advance: view.advance, tick(left) { clock = left; if (left.days !== days) { days = left.days; window = windowFor(days); } view.redraw(); } };
  },
};

const WEEK = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
/** The number is the window. Under it, the day of the week and a glass clock for each hour. */
export const date: Scene = {
  screens: 1.7,
  mount(context) {
    const { facts, W, H } = context, { tall, u } = screenOf(context), ground = groundOf("date", facts), { moments } = facts, several = moments.length > 1;
    const w = tall ? W * 0.88 : W * 0.46, x = W * 0.06, y = tall ? H * 0.04 : H * 0.1, h = tall ? Math.min(H * 0.64, H * 0.985 - y - (several ? 204 : moments.length ? 224 : 80) * u) : H * 0.8, opening = arch(0, 0, w, h, Math.min(0.34, h / w / 3));
    const window = new Window(w, h, (c) => within(c, opening, () => {
      mesh(c, { x: 0, y: 0, w, h }, 5, 7, (a, b, chance) => mix(mix("#3a6fb0", "#f2718f", clamp(b * 1.25)), "#ffd98a", clamp(1.05 - Math.hypot((a - 0.5) * 1.1, b - 0.62) * 2.1) * 0.95 + chance * 0.08), { seed: 6, line: 2.6 * u });
      const day = String(facts.day), size = Math.min((w * 0.78) / widthOf(day, 1), h * 0.78);
      letters(c, day, (w - widthOf(day, size)) / 2, h * 0.3 + size * 0.44, size, { colors: [C.milk, "#ffe2a6", "#ffc27d"], w: size * 0.032 });
      const month = Math.min((w * 0.66) / widthOf(facts.month, 1), h * 0.15), floor = h - 28 * u;
      glass(c, [[-5, floor - month * 1.05], [w * 0.5, floor - month * 1.18], [w + 5, floor - month * 1.05], [w + 5, h + 5], [-5, h + 5]], "#5a1a55", { w: 3.4 * u, shine: 0.5 });
      letters(c, facts.month, (w - widthOf(facts.month, month)) / 2, floor - month * 0.12, month, { colors: ["#ffd7e2", C.pink], w: month * 0.055 });
      const k = Math.min(w, h * 1.1) / 340;
      stem(c, [[-4, h * 0.7], [w * 0.08, h * 0.5], [w * 0.03, h * 0.3], [w * 0.14, h * 0.15]], 4 * k); leaf(c, w * 0.06, h * 0.5, 0.3, 46 * k, 12 * k); leaf(c, w * 0.05, h * 0.36, -0.5, 44 * k, 11 * k, { color: C.lime });
      flower(c, w * 0.15, h * 0.15, 34 * k, { seed: 4 }); flower(c, w * 0.04, h * 0.64, 30 * k, { n: 5, inner: C.coral, outer: "#ffc9a0", seed: 7 }); rose(c, w * 0.95, h * 0.36, 27 * k, { seed: 3 }); leaf(c, w * 0.93, h * 0.42, 2, 40 * k, 11 * k);
    }), { x, y, outline: opening });
    const side = tall ? x : W * 0.58, room = tall ? W * 0.88 : W * 0.36, dotY = tall ? y + h + 34 * u : H * 0.285, dot = (i: number) => (tall ? side + room * 0.44 : side + 16 * u) + ((tall ? room * 0.56 - 15 * u : room - 30 * u) * i) / 6;
    const r = Math.min((tall ? (several ? 38 : 48) : 60) * u, room * 0.15), clockY = tall ? y + h + 72 * u + r : H * 0.55;
    const clocks = moments.map(({ label, time, hour }, i) => {
      const [hours, minutes] = time.split(":").map(Number), cx = !several ? side + r + 4 * u : tall ? W * (moments.length > 2 ? 0.19 + 0.31 * i : 0.27 + 0.46 * i) : side + r + ((room - 2 * r) * i) / (moments.length - 1), color = [C.pink, C.sky, C.amber][i % 3];
      return { label, hour, cx, face: new Window(2 * r + 8, 2 * r + 8, (c) => {
        c.translate(4, 4);
        for (let q = 0; q < 12; q++) glass(c, wedge(r, r, r * 0.6, r, ((q - 0.5) * TAU) / 12, ((q + 0.5) * TAU) / 12, 4), mix(color, q % 2 ? "#fff0d0" : "#8a2a78", q % 2 ? 0.45 : 0.12), { w: 2 * u, streaks: false });
        glass(c, disc(r, r, r * 0.6), "#fff0d2", { w: 2.6 * u });
        for (const [turn, length, line] of [[minutes / 60, 0.82, 3], [((hours % 12) + minutes / 60) / 12, 0.5, 4.6]]) { const a = turn * TAU - TAU / 4; c.strokeStyle = C.lead; c.lineCap = "round"; c.lineWidth = line * u; c.beginPath(); c.moveTo(r, r); c.lineTo(r + Math.cos(a) * r * length, r + Math.sin(a) * r * length); c.stroke(); }
        glass(c, disc(r, r, 4.5 * u, 16), C.fuchsia, { w: 1.4 * u, streaks: false });
      }, { x: cx - r - 4, y: clockY - r - 4, outline: disc(r + 4, r + 4, r) }) };
    });
    clocks.forEach(({ cx }) => context.written({ x: cx - r, y: clockY - r, w: several ? 2 * r : room, h: 2 * r + (several ? (tall ? 56 : 72) * u : 0) }));
    const write = (c: Ink) => {
      c.textAlign = "left"; c.fillStyle = ground.title; c.font = fontOf((tall ? 27 : 44) * u); c.fillText(capitalize(facts.weekday), side, tall ? y + h + 43 * u : H * 0.17);
      WEEK.forEach((day, i) => {
        const today = day === facts.weekday;
        if (today) glass(c, disc(dot(i), dotY, (tall ? 15 : 22) * u), C.amber, { w: 2.6 * u });
        c.textAlign = "center"; c.fillStyle = today ? "#3a1128" : "#7d5563"; c.font = fontOf(Math.max(14, (tall ? 14 : 17) * u), BODY); c.fillText(day[0], dot(i), dotY + (tall ? 5 : 6) * u);
      });
      for (const { cx, hour, label } of clocks) {
        const alone = !several, tx = alone ? cx + r + 20 * u : cx, ty = alone ? clockY + 2 * u : clockY + r + (tall ? 29 : 38) * u;
        c.textAlign = alone ? "left" : "center"; c.fillStyle = ground.title; c.font = fontOf((alone ? (tall ? 32 : 44) : tall ? (moments.length > 2 ? 19.5 : 23) : 28) * u); c.fillText(hour, tx, ty);
        c.fillStyle = ground.soft; c.font = fontOf(Math.max(14, (tall ? 15 : 19) * u), BODY); c.fillText(label, tx, ty + (alone ? 25 : tall ? 20 : 26) * u);
      }
    };
    return paint(context, ground, {
      still(c) { c.save(); c.translate(x, y); frame(c, opening, 7 * u, true); c.restore(); window.hang(c); clocks.forEach(({ face }) => face.hang(c)); write(c); },
      live(c, p) {
        window.dim(c, ease(p / 0.6) * 1.02, lerp(0.1, 0.5, p), 0.7);
        clocks.forEach(({ face }, i) => face.dim(c, ease(part(p, 0.5 + i * 0.12, 0.7 + i * 0.12)) * 1.02, 0.5, 0));
      },
    });
  },
};

/** The leads are the streets and a light runs along them. The map is a drawing; the button opens the real one. */
export const reception: Scene = {
  screens: 2,
  mount(context) {
    const { facts, W, H, full } = context, { tall, u } = screenOf(context), ground = groundOf("reception", facts), width = tall ? W * 0.83 : W * 0.36;
    const texts = stack(context, width, [
      { key: "title", size: (tall ? 38 : 62) * u, color: ground.title, leading: 1.12, height: (tall ? 96 : 220) * u, min: 20 },
      { key: "when", size: (tall ? 21 : 28) * u, color: ground.strong, leading: 1.28, before: 5 * u },
      { key: "address", size: (tall ? 17 : 21) * u, family: BODY, color: ground.soft, leading: 1.38, before: 4 * u, height: 90 * u }, linkRow(ground, tall, u),
    ]), top = tall ? H * 0.965 - texts.height : (H - texts.height) / 2;
    texts.place(tall ? W * 0.085 : W * 0.07, top);
    const w = tall ? W : W * 0.5, h = tall ? top - 24 * u : full, x = W - w, columns = 6, rows = Math.max(6, Math.round((columns * h) / w)), next = random(21);
    const corners = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: columns + 1 }, (_, i): Point => [
      (w * i) / columns + (i % columns ? ((next() - 0.5) * 0.42 * w) / columns + Math.sin(j * 0.9) * w * 0.02 : 0), (h * j) / rows + (j % rows ? ((next() - 0.5) * 0.42 * h) / rows : 0) + Math.sin(i * 1.1) * h * 0.012,
    ]));
    const route: Shape = [[-6, corners[rows - 1][0][1]], corners[rows - 1][0]];
    for (let i = 0, j = rows - 1; i < columns - 2 || j > 2; ) { if (i < columns - 2 && ((i + rows - j) % 2 === 0 || j <= 2)) i++; else j--; route.push(corners[j][i]); }
    const goal = route[route.length - 1], lengths = route.slice(1).map(([a, b], i) => Math.hypot(a - route[i][0], b - route[i][1])), total = lengths.reduce((sum, length) => sum + length, 0);
    const travelled = (t: number) => {
      const done: Shape = [route[0]];
      let rest = t * total;
      for (let i = 0; i < lengths.length; i++) {
        if (rest >= lengths[i]) { done.push(route[i + 1]); rest -= lengths[i]; continue; }
        done.push([lerp(route[i][0], route[i + 1][0], rest / lengths[i]), lerp(route[i][1], route[i + 1][1], rest / lengths[i])]);
        break;
      }
      return done;
    };
    const bloom = (c: Ink, gx: number, gy: number) => { leaf(c, gx, gy, 0.5, 52 * u, 13 * u); leaf(c, gx, gy, 2.6, 50 * u, 13 * u, { color: C.lime }); flower(c, gx, gy, 36 * u, { seed: 3 }); };
    /** The place, over the road that has just arrived. */
    const place = new Window(120 * u, 120 * u, (c) => bloom(c, 60 * u, 60 * u), { x: x + goal[0] - 60 * u, y: goal[1] - 60 * u });
    const window = new Window(w, h, (c) => {
      const pick = random(9), blocks = ["#f8cf86", "#f4a58a", "#ef86a6", "#c9a0e4", "#ffe3b8", "#f7bd9b"];
      for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
        const river = Math.abs(j - Math.floor(rows * 0.62 + Math.sin(i * 1.15) * 0.9)) < 1 && j <= rows - 2, park = j === 1 && (i === 1 || i === 2), block: Shape = [corners[j][i], corners[j][i + 1], corners[j + 1][i + 1], corners[j + 1][i]];
        const color = river ? mix("#3f9fd0", "#8fd3ee", pick()) : park ? mix("#4e9d62", "#a6d069", pick()) : blocks[Math.floor(pick() * 6)];
        if (!river && !park && pick() > 0.5) {
          const middle = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], one = middle(block[0], block[1]), two = middle(block[2], block[3]);
          glass(c, [block[0], one, two, block[3]], color, { w: 2 * u }); glass(c, [one, block[1], block[2], two], mix(color, "#fff2d0", 0.3), { w: 2 * u });
        } else glass(c, block, color, { w: 0 });
        lead(c, block, 7 * u);
      }
      for (const [a, b] of [[0.5, 0.5], [1.5, 0.4], [0.9, 0.75]]) { const [px, py] = corners[1][1]; glass(c, disc(px + (w / columns) * a, py + (h / rows) * b, 9 * u, 18), C.moss, { w: 2 * u, streaks: false }); }
      bloom(c, ...goal);
    }, { x, shade: 0.68, outline: box(0, 0, w, h) });
    return paint(context, ground, { still(c) { window.hang(c); lead(c, tall ? [[0, h], [W, h]] : [[x, 0], [x, full]], 9 * u, true); }, live(c, p) {
      const t = part(p, 0.12, 0.84), road = travelled(t), [fx, fy] = road[road.length - 1];
      c.save(); c.beginPath(); c.rect(x, 0, w, h); c.clip();
      window.dim(c, 0.22 + 0.8 * t, fx / w, fy / h);
      c.translate(x, 0); c.lineCap = c.lineJoin = "round";
      for (const [line, color] of [[22, "rgba(226,40,110,.22)"], [13, "#3a0c28"], [9.5, "#ff2f7e"], [3.6, "#fff0dc"]] as const) { c.strokeStyle = color; c.lineWidth = line * u; trace(c, road, true); c.stroke(); }
      const spark = c.createRadialGradient(fx, fy, 0, fx, fy, 34 * u); spark.addColorStop(0, "rgba(255,248,214,.95)"); spark.addColorStop(1, "rgba(255,200,90,0)");
      c.globalAlpha = 1 - part(t, 0.97, 1); c.fillStyle = spark; c.fillRect(fx - 34 * u, fy - 34 * u, 68 * u, 68 * u); c.restore();
      if (t > 0.96) { c.save(); c.globalAlpha = part(t, 0.96, 1); place.draw(c, 1); c.restore(); }
    } });
  },
};
