import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ceremony, colors, dress, gifts, note, transport } from "./embroidery/detailScenes";
import { gallery } from "./embroidery/galleryScene";
import { countdown, cover, date, map, message, rsvp } from "./embroidery/mainScenes";
import type { Context } from "./embroidery/thread";
import { readFacts, sceneCopy, sceneOrder, type HiloAzulData } from "./facts";
import { hiloAbundantFixture, hiloFixture, hiloReducedFixture } from "./fixtures";
import Invitation from "./Invitation";

const builders = { cover, message, countdown, date, ceremony, map, transport, gallery, dress, colors, gifts, note, rsvp };
/** A canvas that measures and accepts every call, enough to compose the scenes without a browser. */
const context = new Proxy({} as Record<string, unknown>, {
  get(target, key: string) {
    if (key in target) return target[key];
    if (key === "measureText") return (text: string) => ({ width: text.length * parseFloat(String(target.font).match(/([\d.]+)px/)![1]) * 0.45 });
    if (key === "getImageData") return (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4).fill(255) });
    return key.startsWith("create") ? () => ({ addColorStop() {} }) : () => {};
  },
}) as unknown as Context;
beforeAll(() => vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => context }) }));
afterAll(() => vi.unstubAllGlobals());

const long = "Quiero compartir contigo esta noche. ".repeat(13).trim();
const longest: HiloAzulData = {
  ...hiloAbundantFixture,
  content: {
    ...hiloAbundantFixture.content, narrative: { opening: { paragraphs: [long] } },
    details: { ...hiloAbundantFixture.content.details, dressCode: { code: "unspecified", notes: long.slice(0, 200) }, gifts: { mode: "cash_envelopes", details: long }, note: long },
    transport: { ...hiloAbundantFixture.content.transport!, instructions: long },
  },
};
const [photo] = hiloAbundantFixture.assets.filter(({ role }) => role === "gallery");
const withPhotos = (count: number): HiloAzulData => ({ ...hiloFixture, assets: Array.from({ length: count }, (_, i) => ({ ...photo, src: `${photo.src}?${i}` })) });
const orders = { hiloFixture, hiloAbundantFixture, hiloReducedFixture, longest, "without RSVP": { ...hiloReducedFixture, capabilities: {} }, "one photo": withPhotos(1), "eight photos": withPhotos(8) };

describe.each(Object.entries(orders))("Hilo azul scenes: %s", (_name, data) => {
  const markup = renderToStaticMarkup(<Invitation data={data} />);
  it.each([[360, 560, 616], [390, 664, 745], [390, 844, 844], [430, 740, 850], [1440, 900, 900]])("place every text of the page inside a %i x %i screen that grows to %i px without the browser bar", (W, H, full) => {
    const facts = readFacts(data), copy = sceneCopy(facts);
    let enter = 0.86, previous: string | null = null;
    for (const id of sceneOrder(facts)) {
      const scene = builders[id](W, H, { facts, copy: copy[id], days: 328, enter, previous, photo: null, scale: 1, full });
      const section = markup.slice(markup.indexOf(`data-scene="${id}"`)).split("</section>")[0];
      const real = [...section.matchAll(/data-t="(\w+)"/g)].map((match) => match[1]).sort();
      expect(Object.keys(scene.T).filter((key) => !scene.T[key].label).sort(), id).toEqual(real);
      for (const [key, text] of Object.entries(scene.T)) {
        const height = text.box?.[1] ?? text.lines.length * text.s * (text.leading ?? 1.25);
        expect(text.y, `${id}.${key}`).toBeGreaterThanOrEqual(0);
        expect(text.y + height, `${id}.${key}`).toBeLessThanOrEqual(H);
      }
      for (const [x, y, w, h] of scene.photos ?? []) {
        expect(Math.min(x, y, w - 44, h - 44), id).toBeGreaterThanOrEqual(0);
        expect([x + w <= W, y + h <= H], id).toEqual([true, true]);
      }
      expect(scene.photos?.length ?? 0).toBe(id === "gallery" ? facts.gallery.length : 0);
      scene.before?.(context);
      for (const p of [0, 0.5, 1]) { scene.moving?.(context, p, p); scene.live?.(context, { days: 328, hours: 7, minutes: 5, seconds: 30 }, p); }
      expect(scene.G.flatMap((group) => group.p.flat()).some((value) => typeof value === "number" && !Number.isFinite(value)), id).toBe(false);
      enter = scene.exit; previous = scene.ground;
    }
  });
});

it("sews one stitch more around the hoop each second, and starts again after closing the round", () => {
  const facts = readFacts(hiloFixture);
  const scene = countdown(390, 664, { facts, copy: sceneCopy(facts).countdown, days: 328, enter: 0.86, previous: null, photo: null, scale: 1, full: 745 });
  const stitches = (seconds: number) => {
    let empty = 0;
    const counting = new Proxy(context, { get: (target, key: keyof Context) => (key === "arc" ? (_x: number, _y: number, radius: number) => { if (radius === 0.9) empty++; } : target[key]) });
    scene.live!(counting, { days: 328, hours: 7, minutes: 5, seconds }, 0);
    return 60 - empty;
  };
  expect([3, 2, 1, 0, 59, 58].map(stitches)).toEqual([57, 58, 59, 60, 1, 2]);
});
