import type { Reply, Scene, SceneContext } from "@/invitations/kit/scenes/stage";
import type { TimeLeft } from "@/invitations/kit/countdown/useCountdown";
import type { SceneId } from "@/invitations/kit/scenes/facts";
import { pageOf, textsOf, type Texts } from "./layout";
import { branch, clamp, ease, envelope, flower, grain, leaf, mix, newCanvas, place, random, rose, TAU, type Ink, type Piece } from "./material";
import { airOf, ARRIVE, LEAVE, SPARE, stayOf, stopsOf, themeOf, type FlowerName, type StopId, type Theme } from "./stops";

/** Distance between two stops. A layer at distance 1 is seen at its real size. */
const STEP = 6;
/** The layers after each stop, by their distance to it. */
const LAYERS = [1.15, 2.55, 3.95, 5.35];

export type Garden = { flowers: Record<FlowerName, Piece>; roses: [Piece, Piece, Piece]; envelopes: Piece[]; leaves(theme: Theme): [Piece, Piece, Piece] };
let garden: Garden | null = null;
/** Cut once for the whole invitation. */
export function pieces(): Garden {
  if (garden) return garden;
  const leaves = new Map<string, [Piece, Piece, Piece]>();
  garden = {
    flowers: {
      pink: flower(74, ["#e2286a", "#ff6697", "#ffa9c2"]), orange: flower(66, ["#ff7426", "#ffa043", "#ffd27a"], { layers: [8, 6], seed: 3, center: "#b8175a" }), white: flower(62, ["#ffffff", "#fff3e2"], { layers: [7, 5], seed: 5, slim: 0.42 }),
      cream: flower(66, ["#ffd45e", "#ffe59a", "#fff3cc"], { layers: [9, 7, 5], seed: 8, center: "#e8551f" }), lilac: flower(64, ["#7d4fc4", "#a883e4", "#d3bdf5"], { layers: [8, 7, 5], seed: 11 }),
    },
    roses: [rose(52, "#ffb0c6", 2), rose(48, "#ff8a4c", 4), rose(50, "#ffffff", 6)],
    envelopes: [envelope(96, "#fff8ef", "#ff7ba4"), envelope(84, "#ffe39b", "#ff7426"), envelope(90, "#ffc3d4", "#b01650"), envelope(80, "#d9c6f5", "#5a3a92"), envelope(88, "#c4ead2", "#0f4f49")],
    leaves({ leaves: [a, b, d] }) {
      const key = a + b + d;
      if (!leaves.has(key)) leaves.set(key, [branch(190, a, { seed: leaves.size + 1 }), branch(170, b, { seed: leaves.size + 4, round: true, size: 0.24 }), leaf(120, d)]);
      return leaves.get(key)!;
    },
  };
  return garden;
}

/** An uneven opening, cut by hand. */
function opening(c: Ink, a: number, b: number, seed: number) {
  const next = random(seed), n = 11, bumps = Array.from({ length: n }, () => 0.93 + next() * 0.14);
  c.moveTo(a * bumps[0], 0);
  for (let i = 0; i < n; i++) { const middle = ((i + 0.5) * TAU) / n, end = ((i + 1) * TAU) / n, bump = bumps[(i + 1) % n]; c.quadraticCurveTo(Math.cos(middle) * a * 1.12 * bumps[i], Math.sin(middle) * b * 1.12 * bumps[i], Math.cos(end) * a * bump, Math.sin(end) * b * bump); }
  c.closePath();
}
/** A sheet with a clearing in the middle and a garden cut around it. */
function sheet(c: Ink, u: number, color: string, theme: Theme, seed: number, a: number, b: number) {
  const { flowers, roses, leaves } = pieces(), next = random(seed * 17 + 3), greens = leaves(theme), far = 4000, n = 13;
  c.save(); c.beginPath(); opening(c, a, b, seed); c.clip();
  for (const [width, alpha, drop] of [[26, 0.07, 12], [15, 0.09, 8], [6, 0.14, 4]]) { c.save(); c.translate(width * 0.1, drop * u); c.strokeStyle = `rgba(20,8,30,${alpha})`; c.lineWidth = width * 2 * u; c.beginPath(); opening(c, a, b, seed); c.stroke(); c.restore(); }
  c.restore();
  c.fillStyle = color; c.beginPath(); c.rect(-far, -far, 2 * far, 2 * far); opening(c, a, b, seed); c.fill("evenodd");
  c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 1.6 * u; c.beginPath(); opening(c, a, b, seed); c.stroke();
  for (let i = 0; i < n; i++) { const g = (i * TAU) / n + (next() - 0.5) * 0.2, out = 1.02 + next() * 0.1; place(c, greens[i % 3], Math.cos(g) * a * out, Math.sin(g) * b * out, u * (0.85 + next() * 0.4), g + Math.PI + (next() - 0.5) * 1.5, 0.16); }
  for (let i = 0; i < n; i++) { const g = ((i + 0.5) * TAU) / n + (next() - 0.5) * 0.25, out = 1.13 + next() * 0.1, bloom = next() < 0.68 ? flowers[theme.flowers[i % 3]] : roses[i % 3]; place(c, bloom, Math.cos(g) * a * out, Math.sin(g) * b * out, u * (0.62 + next() * 0.5), next() * TAU); }
}

type Picture = { canvas: HTMLCanvasElement; x: number; y: number };
const sheets = new Map<string, Picture>();
/** The same sheet as one picture: while the camera moves it is only made larger. A few are kept, because neighbors share them. */
function picture(key: string, u: number, color: string, theme: Theme, seed: number, a: number, b: number) {
  let found = sheets.get(key);
  if (!found) {
    const x = a * 1.25 + 170 * u, y = b * 1.25 + 170 * u, scale = Math.min(1, 700 / Math.max(x, y));
    found = { canvas: newCanvas(x * 2 * scale, y * 2 * scale), x, y };
    const c = found.canvas.getContext("2d")!;
    c.scale(scale, scale); c.translate(x, y); sheet(c, u, color, theme, seed, a, b);
  }
  sheets.delete(key); sheets.set(key, found);
  if (sheets.size > 13) sheets.delete(sheets.keys().next().value!);
  return found;
}

/** What a stop is made of: its own drawing, in the size of the screen. `t` goes from 0 to 1 while the camera stays. */
export type Drawing = { draw(c: Ink, t: number): void; tick?(left: TimeLeft): void; reply?(reply: Reply, redraw: () => void): void };
export type StopContext = SceneContext & ReturnType<typeof pageOf> & { theme: Theme; texts: Texts; /** Something it draws has just arrived. */ refresh(): void };

/**
 * A section of the walk. Its canvas has the layers behind the stop, the stop
 * and the layers that are already closer than it. The camera leaves in one
 * section and arrives in the next at the same place, so the change is not seen.
 */
export function walk(section: SceneId, own: Array<{ id: StopId; build: (context: StopContext) => Drawing; front?: boolean }>, portrait: boolean): Scene {
  const first = section === "cover", last = section === "rsvp", screens = screensOf(section, own.map(({ id }) => id));
  return {
    screens,
    mount(context) {
      const { facts, W, H, full, still, stage, canvas, style } = context, page = pageOf(context), { tall, u, cx, cy } = page, route = stopsOf(facts, portrait && !still), here = route.indexOf(section);
      const stops = own.filter(({ id }) => route.includes(id)), sectionElement = stage.parentElement!, near = canvas(), back = newCanvas(W * Math.min(1.25, window.devicePixelRatio || 1), full * Math.min(1.25, window.devicePixelRatio || 1)).getContext("2d")!, paper = grain();
      // What is behind is seen through air, so it needs less detail than the stop.
      back.canvas.style.cssText = near.canvas.style.cssText; back.scale(back.canvas.width / W, back.canvas.height / full); context.add(back.canvas);
      const themes = route.map(themeOf), themeAt = (i: number) => themes[clamp(i, 0, route.length - 1)];
      style(stage, { background: themeAt(here).sheets[1] });
      const refresh = () => { for (const part of parts) part.still = null; if (!Number.isNaN(z)) redraw(); };
      const parts = stops.map(({ id, build, front }, i) => { const texts = textsOf(context), theme = themeOf(id); return { still: null as { canvas: HTMLCanvasElement; t: number } | null, at: i * STEP, theme, stay: stayOf(id), front, texts, drawing: build({ ...context, ...page, theme, texts, refresh }) }; });

      /** From how far the page is scrolled to where the camera is, and how long it has been at a stop. */
      const camera = (screens: number) => {
        const leg = LEAVE + ARRIVE;
        // Above the cover there can be something else, like the bar of a demo, or the bounce of Safari.
        let rest = first ? Math.max(0, screens) : screens - ARRIVE;
        if (rest < 0) return { z: -STEP + STEP * ease((LEAVE + Math.max(0, screens)) / leg), t: 0 };
        for (const { at, stay } of parts) {
          if (rest <= stay || (last && at === parts[parts.length - 1].at)) return { z: at, t: 0.03 + 0.97 * clamp(rest / stay) };
          rest -= stay;
          if (rest < leg || at === parts[parts.length - 1].at) return { z: at + STEP * ease(Math.min(rest, at === parts[parts.length - 1].at ? LEAVE : leg) / leg), t: 1 };
          rest -= leg;
        }
        return { z: 0, t: 1 };
      };
      const shift = (z: number, d: number) => Math.sin((here * STEP + z) * 0.55) * W * 0.025 * (d - 1);
      const layers = [-1, 0, ...stops.map((_, i) => i + 1)].flatMap((offset) => {
        const index = here + offset, theme = themes[index];
        return theme && index < route.length - 1 ? LAYERS.map((distance, depth) => ({ at: offset * STEP + distance, depth, theme, seed: (index % 6) * 5 + depth })) : [];
      }).sort((one, other) => other.at - one.at);
      type Layer = (typeof layers)[number];
      const reach = { a: Math.max(W * (tall ? 0.5 : 0.43), 190 * u), b: H * (tall ? 0.455 : 0.47) };
      const light = (z: number) => { const i = here + Math.floor(z / STEP), f = z / STEP - Math.floor(z / STEP); return mix(themeAt(i).light, themeAt(i + 1).light, clamp((f - 0.5) * 2)); };

      const wide = (layer: Layer) => reach.a * [1, 0.92, 0.98, 1.3][layer.depth], high = (layer: Layer) => reach.b * [1, 0.9, 0.98, 1.22][layer.depth], colorOf = ({ depth, theme }: Layer) => theme.sheets[depth % 3 === 0 && depth ? 2 : depth];
      const cutOut = (layer: Layer) => picture([colorOf(layer), layer.seed, W, full, H].join(), u, colorOf(layer), layer.theme, layer.seed, wide(layer), high(layer));
      const drawLayer = (c: Ink, z: number, layer: Layer) => {
        const d = layer.at - z + 1, color = colorOf(layer), { canvas, x, y } = cutOut(layer), px = cx + shift(z, d), left = px - x / d, right = px + x / d, top = cy - y / d, bottom = cy + y / d;
        c.save(); c.globalAlpha = clamp((d - 0.2) / 0.2); c.fillStyle = color;
        if (top > 0) c.fillRect(0, 0, W, top + 0.5); if (bottom < full) c.fillRect(0, bottom - 0.5, W, full - bottom + 1); if (left > 0) c.fillRect(0, top, left + 0.5, bottom - top); if (right < W) c.fillRect(right - 0.5, top, W - right + 1, bottom - top);
        c.drawImage(canvas, left, top, (x * 2) / d, (y * 2) / d);
        c.restore();
      };
      const visible = (z: number, at: number) => { const d = at - z + 1; return d <= 5.9 && d >= 0.22; };
      /** Paints only what is seen through the opening of a layer. The rest is under its paper. */
      const through = (c: Ink, z: number, layer: Layer | undefined, paint: () => void) => {
        const d = layer ? layer.at - z + 1 : 0;
        if (!layer || d < 0.42) { paint(); return; }
        const w = (wide(layer) * 1.24) / d, h = (high(layer) * 1.24) / d;
        c.save(); c.beginPath(); c.rect(Math.floor(cx + shift(z, d) - w), Math.floor(cy - h), Math.ceil(w * 2), Math.ceil(h * 2)); c.clip(); paint(); c.restore();
      };
      /** Paints layers from far to near, with the air there is between them. `from` and `to` are what is already behind and in front. */
      const drawLayers = (c: Ink, z: number, list: Layer[], from: number, to: number) => {
        const tone = light(z), air = (depth: number) => { if (!(depth > 0)) return; c.globalAlpha = 1 - Math.exp(-depth * 0.5); c.fillStyle = tone; c.fillRect(0, 0, W, full); c.globalAlpha = 1; }, seen = list.filter(({ at }) => visible(z, at));
        let before = from;
        seen.forEach((layer, i) => { const d = layer.at - z + 1, depth = Math.max(before, 1) - Math.max(d, 1); through(c, z, layer, () => air(depth)); before = d; through(c, z, seen[i + 1], () => drawLayer(c, z, layer)); });
        air(Math.max(before, 1) - Math.max(to, 1));
      };
      const split = (z: number) => Math.max(0, Math.ceil(z / STEP - 0.13)) * STEP;
      let drawnAt = NaN;
      const drawBack = (z: number) => {
        if (z === drawnAt) return;
        drawnAt = z;
        const glow = back.createRadialGradient(cx, cy * 0.92, 0, cx, cy, Math.max(W, H) * 0.6), stopAt = split(z);
        back.fillStyle = light(z); back.fillRect(0, 0, W, full); glow.addColorStop(0, "rgba(255,255,255,.85)"); glow.addColorStop(1, "rgba(255,255,255,0)"); back.fillStyle = glow; back.fillRect(0, 0, W, full);
        drawLayers(back, z, layers.filter(({ at }) => at >= stopAt), NaN, stopAt - z + 1);
      };
      const edge = 60 * u, sharp = Math.min(tall ? 2 : 1.25, window.devicePixelRatio || 1);
      const paint = (c: Ink, { front, texts, theme, drawing }: (typeof parts)[number], at: number) => { if (!front && !last) texts.mist(c, airOf(theme)); drawing.draw(c, at); };
      let z = NaN, t = 0, wasVisible = false;
      const redraw = () => {
        if (!near.canvas.isConnected) return;
        const stopAt = split(z);
        drawBack(z);
        near.clearRect(0, 0, W, full);
        for (const part of [...parts].reverse()) {
          const d = part.at - z + 1, shown = d < 3.2 && d > (part.front ? 0.035 : 0.22);
          part.texts.move(1 / Math.max(d, 0.05), shown ? shift(z, d) : 0, d < 0.06 ? 0 : part.front ? clamp(1 - (1 / d - 1) * 1.2) : clamp(1 - Math.abs(d - 1) * 2.2));
          if (!shown) continue;
          near.save();
          if (!part.front) { near.globalAlpha = clamp((d - 0.2) / 0.2); near.translate(cx + shift(z, d), cy); near.scale(1 / d, 1 / d); near.translate(-cx, -cy); }
          const at = part.front ? d : z === part.at ? t : z > part.at ? 1 : 0;
          if (part.front || z === part.at) paint(near, part, at);
          else {
            // Away from the stop nothing in it moves, so the camera moves a picture of it.
            if (part.still?.t !== at) { const { canvas } = part.still ?? { canvas: newCanvas((W + 2 * edge) * sharp, (full + 2 * edge) * sharp) }, c = canvas.getContext("2d")!; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); c.scale(sharp, sharp); c.translate(edge, edge); paint(c, part, at); part.still = { canvas, t: at }; }
            near.drawImage(part.still.canvas, -edge, -edge, W + 2 * edge, full + 2 * edge);
          }
          near.restore();
        }
drawLayers(near, z, layers.filter(({ at }) => at < stopAt), stopAt - z + 1, 1);
      };
      // The paper's grain is a repeating picture, so it costs nothing while moving.
      const grained = document.createElement("div");
      grained.style.cssText = `position:absolute;inset:0;pointer-events:none;background:url(${paper.toDataURL()}) 0 0/90px`;
      context.add(grained, true);
      for (const element of stage.querySelectorAll<HTMLElement>("a, input, [data-t='novi']")) style(element, { zIndex: "1" });
      if (!still) stage.addEventListener("focusin", () => { if (!near.canvas.isConnected) return; const { top } = sectionElement.getBoundingClientRect(), goal = first ? 0 : ARRIVE + stayOf(section) * 0.97; if (stage.style.opacity === "0" || -top > (goal + LEAVE) * full) window.scrollBy({ top: top + goal * full }); });

      // The next pictures are cut while the browser rests, so they do not stop the walk.
      const waiting = still ? [] : [...layers].reverse().filter(({ at }) => at >= 0), rest = (work: () => void) => { if ("requestIdleCallback" in window) requestIdleCallback(work); else setTimeout(work, 60); };
      const warm = () => { const layer = waiting.shift(); if (!layer || !near.canvas.isConnected) return; cutOut(layer); rest(warm); };
      rest(warm);

      return {
        advance(p) {
          if (still) { z = 0; t = 1; redraw(); return; }
          // Once the next section covers this one, it does not need to be painted under it.
          const { top, bottom } = sectionElement.getBoundingClientRect(), shown = (first || top <= 0.5) && (last || bottom > full * (0.85 + SPARE));
          const appears = shown && !wasVisible;
          if (shown !== wasVisible || !shown) { stage.style.opacity = shown ? "1" : "0"; stage.style.pointerEvents = shown ? "auto" : "none"; wasVisible = shown; }
          // `p` comes smoothed by the engine; here it goes back to screens of scroll.
          const next = camera((p * (H * 0.72 + (screens - 1) * full) - H * 0.72) / full);
          // Nothing to draw before its turn, or under the section that follows.
          if (!Number.isNaN(z) && !appears && (!shown || (!last && bottom < full * (1 + SPARE) - 1 && z === next.z))) { if (!shown) { z = next.z; t = next.t; } return; }
          if (z === next.z && t === next.t && !appears) return;
          z = next.z; t = next.t; redraw();
        },
        tick(left) { for (const { drawing } of parts) drawing.tick?.(left); for (const part of parts) if (part.drawing.tick) part.still = null; if (parts.some(({ drawing }) => drawing.tick) && !Number.isNaN(z)) redraw(); },
        reply(reply) { for (const { drawing } of parts) drawing.reply?.(reply, redraw); },
      };
    },
  };
}
/** Arrive, stay, leave, and the last screen, with some of it to spare under the next section. */
export function screensOf(section: SceneId, stops: StopId[]) {
  const stays = stops.reduce((sum, id) => sum + stayOf(id), 0) + (stops.length - 1) * (LEAVE + ARRIVE);
  return (section === "cover" ? 0 : ARRIVE) + stays + (section === "rsvp" ? 0 : LEAVE + SPARE) + 1;
}
