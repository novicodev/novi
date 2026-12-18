import { gsap } from "gsap";
import { Flip } from "gsap/Flip";

gsap.registerPlugin(Flip);

export type OpeningVariant = "stationery" | "fullscreen" | "fourfold";
export type OpeningParts = Record<
  "root" | "stage" | "rig" | "float" | "press" | "seal" | "shard1" | "shard2" | "shard3" | "flash" | "sealContact" |
  "flap" | "flapShade" | "flapCast" | "linerShade" | "card" | "cardPaper" | "pocket" | "intro" | "caption" | "groundShadow" | "backdrop",
  HTMLElement
>;
export type OpeningAnchors = Partial<Record<"kicker" | "first" | "amp" | "second" | "date", HTMLElement | null>>;

export type OpeningTimeline = {
  tl: gsap.core.Timeline;
  /** Timeline time at which the flap is fully open: the scrubbable "gesture" range ends here. */
  liftTime: number;
};

/**
 * One master timeline, built paused. Phases: anticipation → seal cracks → flap
 * lifts → letter rises → envelope falls away / letter fills the screen → text
 * travels to the real hero (Flip). Durations scale with `speed`.
 */
export function buildOpeningTimeline(parts: OpeningParts, variant: OpeningVariant, opts: BuildOpts): OpeningTimeline {
  const p = parts;
  const full = variant === "fullscreen";
  const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.inOut" }, onComplete: opts.onDone });
  const shards = [p.shard1, p.shard2, p.shard3];
  const vh = () => p.root.clientHeight;

  // 1 — anticipation: the paper takes a breath and the wax tenses.
  tl.to(p.press, { y: 3, scale: 0.985, duration: 0.16, ease: "power2.out" }, 0)
    .to(p.seal, { scale: 0.94, rotation: -2, duration: 0.16, ease: "power2.out" }, 0)
    .to(p.press, { y: 0, scale: 1, duration: 0.3, ease: "back.out(3)" }, 0.16)
    .to(p.seal, { scale: 1.05, rotation: 2, duration: 0.14, ease: "power1.in" }, 0.16);

  // 2 — the wax cracks into three shards that tumble with gravity.
  const vectors = [
    { x: -vh() * 0.1, y: vh() * 0.2, r: -48 },
    { x: vh() * 0.07, y: vh() * 0.3, r: 38 },
    { x: vh() * 0.02, y: vh() * 0.38, r: 62 },
  ];
  tl.to(p.flash, { opacity: 1, scale: 1.1, duration: 0.12, ease: "power2.out" }, 0.3)
    .to(p.flash, { opacity: 0, scale: 1.5, duration: 0.5, ease: "power1.out" }, 0.42)
    .to(p.sealContact, { opacity: 0, duration: 0.2 }, 0.3);
  shards.forEach((el, i) => {
    const v = vectors[i];
    tl.to(el, { x: v.x * 0.35, y: -vh() * 0.012, rotation: v.r * 0.2, duration: 0.14, ease: "power2.out" }, 0.3)
      .to(el, { x: v.x, y: v.y, rotation: v.r, opacity: 0, duration: 0.75, ease: "power2.in" }, 0.44);
  });

  // 3 — the flap swings up on its top edge; light and cast shadow follow the angle.
  const flapAt = 0.52;
  tl.to(p.flapCast, { opacity: 0, duration: 0.5, ease: "power1.out" }, flapAt)
    .to(p.flap, { rotationX: 180, z: -2, duration: 1.25, ease: "power3.inOut" }, flapAt)
    .fromTo(p.flapShade, { opacity: 0 }, { opacity: 0.42, duration: 0.55, ease: "sine.in" }, flapAt)
    .to(p.flapShade, { opacity: 0.05, duration: 0.65, ease: "sine.out" }, flapAt + 0.55)
    .to(p.linerShade, { opacity: 0.05, duration: 1.2, ease: "power2.out" }, flapAt + 0.2)
    .to(p.rig, { rotationX: 0, rotationY: 0, rotationZ: 0, duration: 1.2, ease: "power2.out" }, flapAt)
    .to(p.stage, { scale: 1.03, duration: 1.2, ease: "power1.inOut" }, flapAt)
    .to(p.groundShadow, { opacity: 0.4, scaleX: 0.92, duration: 1.2 }, flapAt);
  const liftTime = flapAt + 1.25;
  tl.addLabel("lifted", liftTime);

  // 4 — the letter rises out of the pocket and settles with a tiny sway.
  const riseAt = liftTime - 0.35;
  tl.to(p.card, { y: () => -(full ? vh() * 0.13 : p.card.offsetHeight * 0.5), duration: 0.95, ease: "power3.out" }, riseAt)
    .fromTo(p.card, { rotation: 0 }, { rotation: -1.2, duration: 0.4, ease: "sine.out" }, riseAt)
    .to(p.card, { rotation: 0, duration: 0.5, ease: "sine.inOut" }, riseAt + 0.4)
    .to(p.cardPaper, { boxShadow: "0 22px 44px rgba(30,36,24,.34), inset 0 0 0 1px rgba(255,255,255,.55)", duration: 0.9 }, riseAt)
    .to(p.intro, { opacity: 0, y: -10, duration: 0.5 }, 0.2)
    .to(p.caption, { opacity: 0, duration: 0.35 }, 0);

  // 5 — the envelope leaves; the letter grows until it is the whole page.
  const fallAt = riseAt + 0.8;
  tl.to(p.pocket, { y: () => vh() * 0.7, opacity: 0, duration: 0.85, ease: "power2.in" }, fallAt)
    .to(p.flap, { opacity: 0, duration: 0.3 }, fallAt)
    .to(p.groundShadow, { opacity: 0, duration: 0.4 }, fallAt);
  addCoverAndTransfer(tl, p, fallAt + 0.55, opts);

  tl.timeScale(1 / opts.speed);
  return { tl, liftTime };
}

type CoverParts = Pick<OpeningParts, "root" | "stage" | "card" | "cardPaper">;
type BuildOpts = { speed: number; anchors: () => OpeningAnchors; texts: OpeningAnchors; onDone: () => void };

/** Shared finale: the letter grows to be the page, then each text line travels to its hero twin. */
function addCoverAndTransfer(tl: gsap.core.Timeline, p: CoverParts & Partial<Pick<OpeningParts, "pocket">>, coverAt: number, opts: BuildOpts) {
  const vh = () => p.root.clientHeight;
  const coverDur = 1.1;
  // Values are read lazily, when the tween first renders, with everything else at rest.
  tl.to(p.card, {
    x: () => {
      const r = p.cardPaper.getBoundingClientRect();
      return (gsap.getProperty(p.card, "x") as number) + (p.root.clientWidth / 2 - (r.left + r.width / 2)) / (gsap.getProperty(p.stage, "scale") as number);
    },
    y: () => {
      const r = p.cardPaper.getBoundingClientRect();
      return (gsap.getProperty(p.card, "y") as number) + (vh() / 2 - (r.top + r.height / 2)) / (gsap.getProperty(p.stage, "scale") as number);
    },
    duration: coverDur, ease: "power3.inOut",
  }, coverAt)
    .to(p.cardPaper, {
      scaleX: () => p.root.clientWidth / p.cardPaper.getBoundingClientRect().width * (gsap.getProperty(p.cardPaper, "scaleX") as number),
      scaleY: () => vh() / p.cardPaper.getBoundingClientRect().height * (gsap.getProperty(p.cardPaper, "scaleY") as number),
      duration: coverDur, ease: "power3.inOut",
    }, coverAt)
    .to(p.stage, { scale: 1, duration: coverDur, ease: "power3.inOut" }, coverAt);

  // 6 — each line of text travels to its twin in the real hero (Flip does the maths).
  const flipAt = coverAt + coverDur + 0.02;
  const flipDur = 0.95;
  tl.add(() => {
    const targets = opts.anchors();
    (Object.keys(opts.texts) as (keyof OpeningAnchors)[]).forEach((key) => {
      const source = opts.texts[key]; const target = targets[key];
      if (!source || !target) return;
      gsap.set(target, { visibility: "hidden" });
      gsap.to(source, { color: getComputedStyle(target).color, duration: flipDur / opts.speed, ease: "power2.inOut" });
      Flip.fit(source, target, {
        scale: true, duration: flipDur / opts.speed, ease: "power3.inOut",
        // Keep the travelled copy: the identical hero text underneath is revealed as the sheet fades, with no blank frame.
        onComplete: () => { gsap.set(target, { visibility: "visible" }); },
      });
    });
  }, flipAt)
    .to(p.root, { opacity: 0, duration: 0.4, ease: "power1.inOut" }, flipAt + flipDur - 0.1);

}

export type FourfoldParts = Record<
  "root" | "stage" | "rig" | "float" | "press" | "seal" | "sheen" | "flapL" | "flapR" | "flapT" | "flapB" | "shadeL" | "shadeR" | "shadeT" | "shadeB" |
  "interiorShade" | "card" | "cardPaper" | "intro" | "caption" | "ornamentL" | "ornamentR",
  HTMLElement
> & { keepsake: HTMLElement | null };

/**
 * Four triangular flaps meeting at the seal. The side flaps swing away like
 * doors (the seal travels with the right one), then the top and bottom flaps
 * recede, the interior is revealed, and the letter blooms into the page.
 */
export function buildFourfoldTimeline(p: FourfoldParts, opts: BuildOpts): OpeningTimeline {
  const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.inOut" }, onComplete: opts.onDone });

  // 1 — anticipation: the paper breathes and light slides across the gold.
  tl.to(p.press, { scale: 0.992, duration: 0.2, ease: "power2.out" }, 0)
    .to(p.press, { scale: 1, duration: 0.4, ease: "back.out(3)" }, 0.2)
    .to(p.seal, { scale: 0.95, rotation: -3, duration: 0.2, ease: "power2.out" }, 0)
    .to(p.seal, { scale: 1.05, rotation: 2, duration: 0.35, ease: "back.out(2)" }, 0.2)
    .fromTo(p.sheen, { xPercent: -130, opacity: 0 }, { xPercent: 130, opacity: 1, duration: 0.8, ease: "power1.inOut" }, 0.1)
    .to(p.intro, { opacity: 0, duration: 0.4 }, 0.1)
    .to(p.caption, { opacity: 0, duration: 0.35 }, 0);

  // 2 — side flaps swing toward the viewer on their outer edges; they darken as they go edge-on.
  const sideAt = 0.5;
  tl.to(p.flapL, { rotationY: -100, duration: 1.15, ease: "power3.inOut" }, sideAt)
    .to(p.flapR, { rotationY: 100, duration: 1.15, ease: "power3.inOut" }, sideAt + 0.07)
    .to([p.shadeL, p.shadeR], { opacity: 0.6, duration: 1, ease: "sine.in" }, sideAt)
    .to([p.ornamentL, p.ornamentR], { opacity: 0.7, duration: 0.9 }, sideAt + 0.3)
    .to(p.interiorShade, { opacity: 0.55, duration: 1.2, ease: "power2.out" }, sideAt);

  // 3 — top and bottom flaps recede in opposite directions.
  const tbAt = sideAt + 0.75;
  tl.to(p.flapT, { rotationX: 100, duration: 1.2, ease: "power3.inOut" }, tbAt)
    .to(p.flapB, { rotationX: -100, duration: 1.2, ease: "power3.inOut" }, tbAt + 0.06)
    .to([p.shadeT, p.shadeB], { opacity: 0.55, duration: 1, ease: "sine.in" }, tbAt)
    .to(p.interiorShade, { opacity: 0, duration: 1.1, ease: "power2.out" }, tbAt + 0.1);
  const liftTime = tbAt + 1.25;
  tl.addLabel("lifted", liftTime);

  // 4 — the keepsake (if any) blooms in the dark interior; the letter rises out of it.
  const hasKeepsake = !!p.keepsake;
  tl.fromTo(p.card, { scale: 0.9, opacity: hasKeepsake ? 0 : 1 }, { scale: 1, duration: 1.4, ease: "power2.out" }, sideAt + 0.4);
  if (p.keepsake) {
    tl.fromTo(p.keepsake, { opacity: 0, scale: 0.8, rotation: -7 }, { opacity: 1, scale: 1, rotation: 0, duration: 1.2, ease: "power2.out" }, sideAt + 0.6)
      .to(p.card, { opacity: 1, duration: 0.9, ease: "power1.inOut" }, tbAt + 0.9)
      .to(p.keepsake, { opacity: 0, scale: 1.12, duration: 0.9, ease: "power1.inOut" }, tbAt + 1.1);
  }

  // 5 — the letter becomes the page; text flies to the hero.
  addCoverAndTransfer(tl, p, tbAt + (hasKeepsake ? 1.6 : 1.1), opts);
  tl.timeScale(1 / opts.speed);
  return { tl, liftTime };
}
