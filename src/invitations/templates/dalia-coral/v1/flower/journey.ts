import type { TimeLeft } from "@/invitations/kit/countdown/useCountdown";
import type { Facts, SceneId } from "@/invitations/kit/scenes/facts";
import type { Reply, Scene, SceneContext } from "@/invitations/kit/scenes/stage";
import { pageOf, textsOf, type Page, type Texts } from "./layout";
import { clamp, ease, flower, FULL, lerp, newCanvas, offPictures, onPictures, type Ink } from "./material";
import { ARRIVE, LEAVE, SPARE, stayOf, stopsOf, themeOf, type StopId, type Theme } from "./stops";

/** What a stop is made of, in the size of the screen. `t` goes from 0 to 1 while the page stays there. */
export type Drawing = {
  draw(c: Ink, t: number): void;
  /** What goes over the flower. */
  over?(c: Ink, t: number): void;
  /** It changes by itself, so it is never kept as a picture. */
  alive?: boolean;
  tick?(left: TimeLeft): void;
  reply?(reply: Reply): void;
};
export type StopContext = SceneContext & Page & {
  theme: Theme; texts: Texts;
  /** Runs `step` with the milliseconds since the frame before, until it answers false. */
  play(step: (elapsed: number) => boolean): void;
  /** How much of the flower is seen at the answer, from 0 to 1. */
  bloom: { now: number };
  /** Something it draws has just arrived. */
  refresh(): void;
  /** Takes the page to a moment of this stop, from 0 to 1. */
  visit(t: number): void;
};
type Pose = { x: number; y: number; size: number; moment: number; turn: number };

/** Where the flower is at each stop. At the others it is out of the screen. */
function poseOf(id: StopId, { W, H, tall }: Page): Pose | null {
  const wide = tall ? Math.min(W, H * 0.56) : Math.min(W, H * 1.6);
  const poses: Partial<Record<StopId, [number, number, number, number, number]>> = tall
    ? { cover: [0.5, 0.5, 1.5, 14, 0], portrait: [0.93, 0.93, 1.15, 23, 0.25], message: [0.5, 0.165, 1.72, FULL, 0.5], countdown: [0.88, 0.085, 1.15, FULL, 1.25], note: [0.86, 0.1, 1.2, FULL, 0.4], rsvp: [0.5, 0.215, 1.05, 14, 0] }
    : { cover: [0.72, 0.5, 0.74, 14, 0], portrait: [0.86, 0.72, 0.6, 23, 0.25], message: [0.78, 0.5, 0.98, FULL, 0.5], countdown: [0.82, 0.36, 0.6, FULL, 1.25], note: [0.84, 0.5, 0.74, FULL, 0.4], rsvp: [0.74, 0.5, 0.72, 14, 0] };
  const pose = poses[id];
  return pose ? { x: pose[0] * W, y: pose[1] * H, size: pose[2] * wide, moment: pose[3], turn: pose[4] } : null;
}

/** The color of the next section rises with the edge of a petal. */
function rise(c: Ink, W: number, full: number, from: string, to: string, t: number, odd: boolean) {
  c.fillStyle = from; c.fillRect(0, 0, W, full);
  if (t <= 0) return;
  const y = full * (1 - ease(t)), k = Math.sin(t * Math.PI) * full * 0.16;
  const [one, other] = odd ? [0, W] : [W, 0], x = (share: number) => lerp(one, other, share);
  c.fillStyle = to; c.beginPath(); c.moveTo(one, full); c.lineTo(one, y + k * 0.8); c.bezierCurveTo(x(0.3), y + k * 0.75, x(0.42), y - k * 1.05, x(0.74), y - k * 0.8); c.bezierCurveTo(x(0.86), y - k * 0.72, x(0.94), y - k * 0.5, other, y - k * 0.3); c.lineTo(other, full); c.closePath(); c.fill();
}

/**
 * A section of the invitation. One section starts the change of color and the
 * next one finishes it at the same place, so the flower that crosses both is
 * seen as one, and only one canvas is drawn at a time.
 */
export function walk(section: SceneId, own: Array<{ id: StopId; build: (context: StopContext) => Drawing }>, portrait: boolean): Scene {
  const first = section === "cover", last = section === "rsvp";
  return {
    screens: (facts) => screensOf(section, own.map(({ id }) => id), facts),
    mount(context) {
      const { facts, W, H, full, still, stage, canvas, style } = context, page: Page = { ...pageOf(context), W, H, full }, route = stopsOf(facts, portrait && !still), here = route.indexOf(section), screens = screensOf(section, own.map(({ id }) => id), facts);
      const sectionElement = stage.parentElement!, c = canvas(), bloom = { now: 0 }, leg = LEAVE + ARRIVE, sharp = Math.min(page.tall ? 2 : 1.25, window.devicePixelRatio || 1);
      let place = NaN, stay = 0, shown = false, painting = false;
      const play = (step: (elapsed: number) => boolean) => {
        let before = 0;
        const frame = (now: number) => { if (!c.canvas.isConnected) return; const going = step(before ? Math.min(60, now - before) : 0); before = now; ask(); if (going) requestAnimationFrame(frame); };
        requestAnimationFrame(frame);
      };
      const refresh = () => arrived(), visit = (t: number) => { if (c.canvas.isConnected) window.scrollBy({ top: sectionElement.getBoundingClientRect().top + (ARRIVE + stayOf(section, facts) * t) * full }); };
      const parts = own.filter(({ id }) => route.includes(id)).map(({ id, build }, i) => { const texts = textsOf(context); return { at: i, id, texts, picture: null as { canvas: HTMLCanvasElement; t: number } | null, drawing: build({ ...context, ...page, theme: themeOf(id), texts, play, bloom, refresh, visit }) }; }), final = parts[parts.length - 1];
      style(stage, { background: themeOf(section).back });

      /** From how far the page is scrolled to which stop it is at, and for how long. Between two stops `place` has decimals. */
      const read = (scrolled: number) => {
        // Above the cover there can be something else, like the bar of a demo, or the bounce of Safari.
        let rest = first ? Math.max(0, scrolled) : scrolled - ARRIVE;
        if (rest < 0) return { place: -1 + clamp((LEAVE + Math.max(0, scrolled)) / leg, 0.5), stay: 0 };
        for (const { at, id } of parts) {
          const here = stayOf(id, facts);
          if (rest <= here || (last && at === final.at)) return { place: at, stay: 0.03 + 0.97 * clamp(rest / here) };
          rest -= here;
          if (rest < leg || at === final.at) return { place: at + Math.min(rest, at === final.at ? LEAVE : leg) / leg, stay: 1 };
          rest -= leg;
        }
        return { place: 0, stay: 1 };
      };
      const drawFlower = () => {
        const a = Math.floor(place), t = ease(place - a), from = route[here + a] ? poseOf(route[here + a], page) : null, to = t && route[here + a + 1] ? poseOf(route[here + a + 1], page) : null;
        if (!from && !to) return;
        const one = from ?? { ...to!, x: -W * 0.45, y: -H * 0.45, size: to!.size * 0.8, turn: to!.turn - 0.8 }, two = t ? to ?? { ...from!, x: W * 1.35, y: -H * 0.45, size: from!.size * 0.9, turn: from!.turn + 0.8 } : one, at = (key: keyof Pose) => lerp(one[key], two[key], t);
        const grown = route[here + a + (t > 0.5 ? 1 : 0)] === "rsvp" ? bloom.now : 0;
        flower(c, at("x"), at("y"), at("size") * (first ? lerp(0.72, 1, opening) : 1), lerp(at("moment"), FULL, grown), at("turn") + grown * 0.35);
      };
      const paint = () => {
        if (!c.canvas.isConnected || Number.isNaN(place)) return;
        const a = Math.floor(place), t = place - a, back = (i: number) => themeOf(route[clamp(here + i, 0, route.length - 1)]).back;
        rise(c, W, full, back(a), back(a + 1), t, Math.abs(here + a) % 2 === 1);
        const seen = parts.flatMap((item) => {
          const away = item.at - place, y = (away > 0 ? 1 - ease(1 - away) : -ease(-away)) * full, opacity = Math.abs(away) >= 1 ? 0 : away > 0 ? clamp((0.5 - away) / 0.3) : clamp((0.45 + away) / 0.3);
          item.texts.move(y, opacity);
          return opacity ? [{ item, y, opacity, t: away === 0 ? stay : away > 0 ? 0 : 1 }] : [];
        });
        const layer = (draw: (item: (typeof parts)[number], t: number) => void) => { for (const { item, y, opacity, t: at } of seen) { c.save(); c.globalAlpha = opacity; c.translate(0, y); draw(item, at); c.restore(); } };
        layer((item, at) => {
          if (item.at === place || item.drawing.alive) { item.drawing.draw(c, at); return; }
          // While the page moves nothing changes in a section, so a picture of it moves.
          if (item.picture?.t !== at) { const still = item.picture?.canvas ?? newCanvas(W * sharp, full * sharp), ink = still.getContext("2d")!; ink.setTransform(1, 0, 0, 1, 0, 0); ink.clearRect(0, 0, still.width, still.height); ink.scale(sharp, sharp); item.drawing.draw(ink, at); item.picture = { canvas: still, t: at }; }
          c.drawImage(item.picture.canvas, 0, 0, W, full);
        });
        drawFlower();
        layer((item, at) => item.drawing.over?.(c, at));
      };
      const ask = () => { if (painting || !shown) return; painting = true; requestAnimationFrame(() => { painting = false; paint(); }); };
      const arrived = () => { if (!c.canvas.isConnected) { offPictures(arrived); return; } for (const item of parts) item.picture = null; ask(); };
      let opening = first && !still && window.scrollY < full * 0.2 ? 0 : 1;
      if (!opening) { let time = 0; play((elapsed) => { time += elapsed; opening = 1 - (1 - clamp(time / 2400)) ** 3; return opening < 1; }); }
      if (!still) stage.addEventListener("focusin", () => { if (!c.canvas.isConnected) return; const { top } = sectionElement.getBoundingClientRect(), goal = first ? 0 : ARRIVE + stayOf(section, facts) * 0.97; if (!shown || -top > (goal + LEAVE) * full) window.scrollBy({ top: top + goal * full }); });
      onPictures(arrived);

      return {
        advance(p) {
          if (still) { shown = true; place = 0; stay = 1; paint(); return; }
          // Once the next section covers this one, it does not need to be painted under it.
          const { top, bottom } = sectionElement.getBoundingClientRect(), visible = (first || top <= 0.5) && (last || bottom > full * (0.85 + SPARE));
          const appears = visible && !shown;
          if (visible !== shown || !visible) { stage.style.opacity = visible ? "1" : "0"; stage.style.pointerEvents = visible ? "auto" : "none"; shown = visible; }
          // `p` comes smoothed by the engine; here it goes back to screens of scroll.
          const next = read((p * (H * 0.72 + (screens - 1) * full) - H * 0.72) / full), before = place;
          if (next.place === place && next.stay === stay && !appears) return;
          place = next.place; stay = next.stay;
          // Nothing to draw before its turn, or once the next section covers it.
          if (!visible || (!last && bottom < full * (1 + SPARE) - 1 && before === place && !appears)) return;
          paint();
        },
        tick(left) { for (const { drawing } of parts) drawing.tick?.(left); if (parts.some(({ drawing }) => drawing.tick)) ask(); },
        reply(reply) { for (const { drawing } of parts) drawing.reply?.(reply); ask(); },
      };
    },
  };
}
/** Arrive, stay, leave, and the last screen, with some of it to spare under the next section. */
export function screensOf(section: SceneId, stops: StopId[], facts: Pick<Facts, "gallery">) {
  const stays = stops.reduce((sum, id) => sum + stayOf(id, facts), 0) + (stops.length - 1) * (LEAVE + ARRIVE);
  return (section === "cover" ? 0 : ARRIVE) + stays + (section === "rsvp" ? 0 : LEAVE + SPARE) + 1;
}
