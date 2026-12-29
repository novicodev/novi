import { placePhotos } from "@/invitations/kit/gallery/placed";
import { computeTimeLeft } from "@/invitations/kit/countdown/useCountdown";
import { sceneCopy, type Facts, type SceneId } from "../facts";
import { ceremony, colors, dress, gifts, note, transport } from "./detailScenes";
import { forgetMeasures } from "./fitText";
import { gallery } from "./galleryScene";
import { countdown, cover, date, map, message, rsvp } from "./mainScenes";
import { lastReply, REPLY_EVENT, type Reply } from "@/invitations/kit/scenes/reply";
import type { Scene, SceneBuilder } from "./scene";
import { clamp, contextOf, createCanvas, drawCloth, drawFolds, drawStitch, isLight, type Context, type Stitch } from "./thread";

const BUILDERS: Record<SceneId, SceneBuilder> = { cover, message, countdown, date, ceremony, map, transport, gallery, dress, colors, gifts, note, rsvp };
/** Screens of scroll each section holds while it is sewn. */
const SPAN: Partial<Record<SceneId, number>> = { message: 1.1, countdown: 1.9, date: 1.9, ceremony: 1.8, map: 2, transport: 2.1, gallery: 2.1, dress: 1.9, colors: 1.6, gifts: 2.6 };
const FONTS = ["100px \"Hilo Script\"", "40px \"Hilo Block\"", "30px \"Hilo Serif\"", "500 18px \"Hilo Sans\""];
const NEEDLE = `<svg viewBox="0 0 74 16" width="74" height="16"><path d="M2 11 50 12.6q12 .3 21-2.6" fill="none" stroke="#0b2747" stroke-opacity=".25" stroke-width="3"/><path d="M0 8 46 5.2q20-1 26 .9 3 1.9 0 3.8-6 1.9-26 .9Z" fill="#c3ccd6"/><path d="M4 7.7 46 5.900q18-.8 24 .7" fill="none" stroke="#fff" stroke-width="1.2"/><path d="M56 8h11" stroke="#46586c" stroke-width="1.7" stroke-linecap="round"/></svg>`;

type Layer = { canvas: HTMLCanvasElement; c: Context };
const layer = (): Layer => { const canvas = createCanvas(1, 1); return { canvas, c: contextOf(canvas) }; };

/** One section: its canvases, its stitches and the real text of the page set in its place. */
class SceneView {
  progress = 0;
  target = 0;
  private max = 0;
  private ready = false;
  private asked = false;
  private early = 0;
  private sewn: number[];
  private readonly cloth = layer();
  private readonly pieces: Layer | null;
  private readonly top: Layer | null;
  private readonly labels: HTMLElement[] = [];
  private undo: Array<() => void> = [];
  private answer: Stitch[] = [];

  constructor(readonly id: SceneId, readonly section: HTMLElement, readonly scene: Scene, private readonly W: number, private readonly H: number, private readonly scale: number, private readonly start: string) {
    this.sewn = scene.G.map(() => 0);
    this.pieces = scene.live || scene.moving || scene.reply ? layer() : null;
    this.top = scene.front ? layer() : null;
    this.stage.prepend(...this.layers.map(({ canvas }) => canvas));
    section.style.backgroundColor = scene.ground;
    this.setText();
    const buttons = this.stage.querySelectorAll<HTMLElement>("[data-gallery] button");
    scene.photos?.forEach(([left, top, width, height], i) => { if (buttons[i]) Object.assign(buttons[i].style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` }); });
    if (scene.photos) this.undo.push(() => buttons.forEach((button) => button.removeAttribute("style")));
  }
  private get layers() { return [this.cloth, this.pieces, this.top].filter((item) => item !== null); }
  get stage() { return this.section.firstElementChild as HTMLElement; }

  private setText() {
    for (const [key, text] of Object.entries(this.scene.T)) {
      let element = this.stage.querySelector<HTMLElement>(`[data-t="${key}"]`);
      if (!element && text.label) {
        element = document.createElement("span");
        element.dataset.t = key; element.ariaHidden = "true";
        this.stage.append(element); this.labels.push(element);
      }
      if (!element) continue;
      const target = element, style = target.getAttribute("style"), nodes = [...target.childNodes];
      if (text.lines.length) target.replaceChildren(text.lines.join("\n"));
      const [width, height] = text.box ?? [0, 0], centered = text.align === "center";
      Object.assign(target.style, {
        font: text.f.replace("$px", `${text.s.toFixed(2)}px/${text.leading ?? 1.25}`), color: text.c, top: `${text.y}px`,
        ...(text.align === "right" ? { right: `${this.W - text.x}px`, textAlign: "right" } : { left: `${centered && width ? text.x - width / 2 : text.x}px` }),
        ...(centered ? { textAlign: "center", transform: width ? "" : "translateX(-50%)" } : {}),
        ...(width ? { width: `${width}px`, ...(height ? { height: `${height}px` } : {}) } : {}), ...(text.bg ? { backgroundColor: text.bg } : {}),
      });
      this.undo.push(() => { target.replaceChildren(...nodes); if (style === null) target.removeAttribute("style"); else target.setAttribute("style", style); });
    }
  }
  prepare() {
    if (this.ready) return;
    this.ready = true;
    if (this.scene.photos && !this.asked) { this.asked = true; placePhotos(this.stage, () => this.workAhead()); }
    const { cloth: { c }, scene, W, H, scale } = this;
    for (const item of this.layers) { item.canvas.width = Math.round(W * scale); item.canvas.height = Math.round(H * scale); item.c.setTransform(scale, 0, 0, scale, 0, 0); }
    drawCloth(c, W, H, scene.ground); drawFolds(c, W, H, 1, isLight(scene.ground)); scene.before?.(c);
    this.sewn.fill(0); this.sew();
    this.answer.forEach((stitch) => drawStitch(this.pieces!.c, stitch));
  }
  /** With a pause between parts, so the scroll goes on meanwhile. */
  private workAhead() { clearTimeout(this.early); this.early = window.setTimeout(() => { if (this.scene.ahead?.()) this.workAhead(); else this.move(); }, 90); }
  /** Far from the screen it holds no memory. */
  release() {
    if (!this.ready) return;
    this.ready = false;
    for (const { canvas } of this.layers) canvas.width = canvas.height = 1;
  }
  /** Stitches stay sewn when the guest scrolls back; the moving pieces do follow the scroll. */
  moveTo(progress: number, needle?: HTMLElement) { this.progress = progress; this.max = Math.max(this.max, progress); this.sew(needle); }
  private sew(needle?: HTMLElement) {
    if (!this.ready) return;
    const c = (this.top ?? this.cloth).c;
    let tip: Stitch | null = null;
    this.scene.G.forEach(({ a, b, p, needle: led }, i) => {
      const until = Math.floor(p.length * clamp((this.max - a) / (b - a)));
      for (let k = this.sewn[i]; k < until; k++) drawStitch(c, p[k]);
      if (until > this.sewn[i] && led && until < p.length) tip = p[until - 1];
      this.sewn[i] = Math.max(until, this.sewn[i]);
    });
    if (tip && needle) {
      const [x1, y1, x2, y2] = tip as Stitch;
      if (needle.parentElement !== this.stage) this.stage.append(needle);
      needle.style.transform = `translate(${x2}px,${y2}px) rotate(${clamp(Math.atan2(y2 - y1, x2 - x1), -0.9, 0.9) * 57.3 - 24}deg)`;
      needle.style.opacity = "1";
    }
    this.move();
    this.tick();
  }
  private move() {
    if (!this.ready || !this.scene.moving) return;
    this.pieces!.c.clearRect(0, 0, this.W, this.H);
    this.scene.moving(this.pieces!.c, this.progress, this.max);
  }
  tick() {
    if (!this.ready || !this.scene.live) return;
    this.pieces!.c.clearRect(0, 0, this.W, this.H);
    this.scene.live(this.pieces!.c, computeTimeLeft(this.start) ?? { days: 0, hours: 0, minutes: 0, seconds: 0 }, this.max);
  }
  /** Sews the guest's name, with flowers and a bow when they are coming. */
  sewReply({ name, coming, settled }: Reply, instant: boolean) {
    const { reply } = this.scene;
    if (!reply) return;
    this.prepare();
    const stitches = [...(name ? reply.name(name) : []), ...(coming ? reply.party : [])], { c } = this.pieces!, duration = instant || settled ? 0 : coming ? 3000 : 1000;
    this.answer = stitches;
    c.clearRect(0, 0, this.W, this.H);
    let next = 0, began = 0;
    const step = (now: number) => {
      if (this.answer !== stitches || !this.ready) return;
      began ||= now;
      const until = duration ? Math.floor(stitches.length * clamp((now - began) / duration)) : stitches.length;
      for (; next < until; next++) drawStitch(c, stitches[next]);
      if (next < stitches.length) requestAnimationFrame(step);
    };
    step(performance.now());
  }
  destroy() {
    clearTimeout(this.early);
    this.answer = [];
    this.undo.forEach((restore) => restore());
    [...this.layers.map(({ canvas }) => canvas), ...this.labels].forEach((node) => node.remove());
    this.section.style.removeProperty("background-color");
  }
}

/**
 * Turns the readable page into the embroidery. It is an enhancement: if it
 * never runs, or the screen is too short for the scenes, the page stays as
 * the server sent it. Returns how to undo it.
 */
export function mountEmbroidery(root: HTMLElement, facts: Facts): () => void {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, copy = sceneCopy(facts), sections = [...root.querySelectorAll<HTMLElement>("[data-scene]")];
  const probe = document.createElement("div"), needle = document.createElement("span"), stop = new AbortController(), listen = { signal: stop.signal, passive: true };
  let views: SceneView[] = [], W = 0, H = 0, full = 0, run = 0, frameId = 0, last = 0, coverStart = 0, idle = 0, resizing = 0, greeted = false, reply: Reply | null = null;
  probe.style.cssText = "position:fixed;top:0;width:0;height:100vh;height:calc(100svh - var(--action-space, 0px));visibility:hidden;pointer-events:none";
  needle.innerHTML = NEEDLE; needle.dataset.needle = ""; needle.ariaHidden = "true";
  root.append(probe);

  const progressOf = (view: SceneView) => {
    const { top, height } = view.section.getBoundingClientRect(), travel = height > full * 1.3 ? height - full : -H * 0.04;
    return clamp((H * 0.72 - top) / (H * 0.72 + travel));
  };
  /** Draws what is on screen now, what comes next when the browser is idle, and forgets what is far. */
  const nearby = () => {
    let next: SceneView | undefined;
    for (const view of views) {
      const { top, bottom } = view.section.getBoundingClientRect();
      if (top < H && bottom > 0) view.prepare();
      else if (top < H * 2 && bottom > -H) next ??= view;
      else if (top > H * 3.5 || bottom < -H * 2.5) view.release();
    }
    if (next) { clearTimeout(idle); idle = window.setTimeout(() => next.prepare(), 60); }
  };
  const animate = (now: number) => {
    const elapsed = clamp(now - last, 0, 64), ease = 1 - Math.exp(-elapsed / 150);
    let moving = false;
    last = now;
    for (const view of views) {
      if (view.id === "cover" && coverStart && view.target < 1) { const t = clamp((now - coverStart) / 5000); view.target = t; view.moveTo(t * t * (3 - 2 * t), needle); moving = true; continue; }
      const left = view.target - view.progress;
      if (Math.abs(left) < 0.0004) continue;
      view.moveTo(Math.abs(left) < 0.002 ? view.target : view.progress + left * ease, needle);
      moving = true;
      if (view.id === "rsvp" && !greeted && view.progress > 0.6) { greeted = true; const name = view.stage.querySelector("input")?.value.trim(); if (name && !reply) view.sewReply(reply = { name, coming: false }, false); }
    }
    if (!moving) needle.style.opacity = "0";
    frameId = moving ? requestAnimationFrame(animate) : 0;
  };
  const wake = () => { if (!frameId) { last = performance.now(); frameId = requestAnimationFrame(animate); } };
  const onScroll = () => {
    nearby();
    if (still) return;
    for (const view of views) if (view.id !== "cover") view.target = progressOf(view);
    wake();
  };
  const clear = () => { run++; clearTimeout(idle); cancelAnimationFrame(frameId); frameId = 0; needle.remove(); views.forEach((view) => view.destroy()); views = []; };

  const build = (first: boolean) => {
    clear();
    const current = run;
    W = root.clientWidth; H = probe.clientHeight;
    if (W < 300 || H < 480) { delete root.dataset.sewn; return; }
    const reading = window.scrollY > 40 ? sections.find((section) => section.getBoundingClientRect().bottom > H * 0.3) : undefined;
    const photo = root.querySelector<HTMLImageElement>("img[data-photo]"), scale = Math.min(2, window.devicePixelRatio || 1), days = computeTimeLeft(facts.start)?.days ?? 0, images = [...root.querySelectorAll<HTMLImageElement>("[data-gallery] img")];
    sections.forEach((section) => section.style.setProperty("--span", String(still ? 1 : SPAN[section.dataset.scene as SceneId] ?? 1)));
    root.dataset.sewn = "";
    full = Math.max(H, (sections[0].firstElementChild as HTMLElement).clientHeight);
    if (reading) window.scrollTo({ top: window.scrollY + reading.getBoundingClientRect().top, behavior: "instant" });
    let enter = 0.86, previous: string | null = null;
    const next = (i: number) => {
      if (run !== current || i >= sections.length) return;
      const id = sections[i].dataset.scene as SceneId;
      const scene = BUILDERS[id](W, H, { facts, copy: copy[id], days, enter, previous, photo: photo?.naturalWidth ? photo : null, images, scale, full });
      const view = new SceneView(id, sections[i], scene, W, full, scale, facts.start);
      enter = scene.exit; previous = scene.ground; views.push(view);
      if (still || (id === "cover" && (!first || reading))) { view.target = 1; view.moveTo(1); }
      if (id === "cover") { view.prepare(); if (view.target < 1) coverStart = performance.now(); }
      if (id === "rsvp" && reply) view.sewReply(reply, true);
      onScroll();
      setTimeout(() => next(i + 1), 16);
    };
    next(0);
  };

  const photo = root.querySelector<HTMLImageElement>("img[data-photo]");
  const assets = Promise.allSettled([...FONTS.map((font) => document.fonts.load(font, "Rñ329")), photo?.decode()]);
  Promise.race([assets, new Promise((resolve) => setTimeout(resolve, 4000))]).then(() => {
    if (stop.signal.aborted) return;
    forgetMeasures();
    reply = lastReply(root);
    build(true);
    addEventListener("scroll", onScroll, listen);
    addEventListener("resize", () => {
      clearTimeout(resizing);
      // The address bar and the keyboard change the height; only a real change sews again.
      resizing = window.setTimeout(() => { if (root.clientWidth !== W || (Math.abs(probe.clientHeight - H) > 120 && !root.querySelector("input:focus"))) build(false); }, 250);
    }, listen);
    root.addEventListener(REPLY_EVENT, (event) => { reply = (event as CustomEvent<Reply>).detail; views.find((view) => view.id === "rsvp")?.sewReply(reply, still); }, listen);
  });
  const second = setInterval(() => {
    const view = views.find(({ id }) => id === "countdown"), box = view?.section.getBoundingClientRect();
    if (box && !document.hidden && box.top < H && box.bottom > 0) view!.tick();
  }, 1000);

  return () => {
    stop.abort(); clearInterval(second); clearTimeout(resizing); clear(); probe.remove();
    delete root.dataset.sewn;
    sections.forEach((section) => section.style.removeProperty("--span"));
  };
}
