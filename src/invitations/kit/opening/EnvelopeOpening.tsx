"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { gsap } from "gsap";
import { buildFourfoldTimeline, buildOpeningTimeline, type FourfoldParts, type OpeningAnchors, type OpeningParts, type OpeningTimeline, type OpeningVariant } from "./timeline";
import { Sprig } from "./ornaments";
import { openingPalettes, paletteVars, type OpeningPalette } from "./palettes";
import styles from "./EnvelopeOpening.module.css";

export type EnvelopeOpeningProps = {
  variant?: OpeningVariant;
  palette?: OpeningPalette;
  /** Two-letter monogram, used on the seal unless `emblem` is given. */
  monogram: string;
  /** Replaces the monogram on the seal (e.g. `<SprigEmblem />`). */
  emblem?: ReactNode;
  /** Object shown in the dark interior before the letter appears (fourfold). */
  keepsake?: ReactNode;
  /** Sprig ornaments on the flaps (fourfold). Defaults to true. */
  ornaments?: boolean;
  names: [string, string];
  kicker?: string;
  dateLabel: string;
  label?: string;
  /** Accessible name of the open action. */
  openLabel: string;
  /** Resolve the hero text twins at transfer time (`data-envelope-anchor`). */
  anchors: () => OpeningAnchors;
  /** 1 = designed pace; larger is slower. */
  speed?: number;
  /** Escape hatch for QA harnesses: receive the master timeline. */
  onTimeline?: (timeline: OpeningTimeline | null) => void;
  onOpen?: () => void;
  onOpened?: () => void;
  /** Incrementing value replays the opening. */
  replayKey?: number;
};

type Phase = "idle" | "dragging" | "playing" | "done";

export function EnvelopeOpening({
  variant = "stationery", palette = openingPalettes["sage-gold"], monogram, emblem, keepsake, ornaments = true, names, kicker = "¡NOS CASAMOS!", dateLabel,
  label = "Ábreme", openLabel, anchors, speed = 1, onTimeline, onOpen, onOpened, replayKey = 0,
}: EnvelopeOpeningProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const handle = useRef<OpeningTimeline | null>(null);
  const idle = useRef<gsap.core.Tween | null>(null);
  const phase = useRef<Phase>("idle");
  const [status, setStatus] = useState("");
  const callbacks = useRef({ anchors, onOpen, onOpened, onTimeline });
  useEffect(() => { callbacks.current = { anchors, onOpen, onOpened, onTimeline }; });
  const setVisible = useCallback((visible: boolean) => { if (rootRef.current) rootRef.current.hidden = !visible; }, []);

  const finish = useCallback(() => {
    handle.current?.tl.kill();
    handle.current = null;
    idle.current?.kill();
    phase.current = "done";
    callbacks.current.onTimeline?.(null);
    setVisible(false);
    setStatus("");
    callbacks.current.onOpened?.();
  }, [setVisible]);

  // (Re)build whenever the variant, speed or replay key changes.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) { setVisible(false); callbacks.current.onOpened?.(); return; }
    setVisible(true);
    phase.current = "idle";
    const q = (name: string) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!;
    const classic = ["root", "stage", "rig", "float", "press", "seal", "shard1", "shard2", "shard3", "flash", "sealContact", "flap", "flapShade", "flapCast",
      "linerShade", "card", "cardPaper", "pocket", "intro", "caption", "groundShadow", "backdrop"];
    const fourfold = ["root", "stage", "rig", "float", "press", "seal", "sheen", "flapL", "flapR", "flapT", "flapB", "shadeL", "shadeR", "shadeT", "shadeB",
      "interiorShade", "card", "cardPaper", "intro", "caption", "ornamentL", "ornamentR"];
    const parts = Object.fromEntries((variant === "fourfold" ? fourfold : classic).map((n) => [n, n === "root" ? root : q(n)]));
    const keepsakeEl = root.querySelector<HTMLElement>('[data-part="keepsake"]');
    if (variant === "fourfold") {
      // Optional pieces may be absent; give the timeline harmless stand-ins.
      for (const n of ["ornamentL", "ornamentR"]) if (!parts[n]) parts[n] = document.createElement("span");
    }
    const texts: OpeningAnchors = {};
    root.querySelectorAll<HTMLElement>("[data-card-anchor]").forEach((el) => { texts[el.dataset.cardAnchor as keyof OpeningAnchors] = el; });
    const ctx = gsap.context(() => {
      gsap.set(root, { opacity: 1 });
      const build = { speed, anchors: () => callbacks.current.anchors(), texts, onDone: finish };
      handle.current = variant === "fourfold"
        ? buildFourfoldTimeline({ ...(parts as unknown as FourfoldParts), keepsake: keepsakeEl }, build)
        : buildOpeningTimeline(parts as unknown as OpeningParts, variant, build);
      callbacks.current.onTimeline?.(handle.current);
      idle.current = gsap.to(parts.float, { y: -4, rotation: 0.35, duration: 4.5, ease: "sine.inOut", yoyo: true, repeat: -1 });
    }, root);
    const onVisibility = () => { if (document.hidden && phase.current === "playing") finish(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      handle.current?.tl.kill();
      handle.current = null;
      ctx.revert();
      callbacks.current.onTimeline?.(null);
    };
    // palette, keepsake and ornaments are render-only: a parent re-render must never rebuild (and so reopen) the envelope.
  }, [variant, speed, replayKey, finish, setVisible]);

  const play = useCallback(() => {
    const h = handle.current;
    if (!h || phase.current === "playing" || phase.current === "done") return;
    phase.current = "playing";
    idle.current?.kill();
    gsap.to(rootRef.current!.querySelector('[data-part="float"]'), { y: 0, rotation: 0, duration: 0.3 });
    callbacks.current.onOpen?.(); // inside the gesture: lets the page start audio on mobile
    setStatus("Abriendo la invitación. Puedes omitirla en cualquier momento.");
    gsap.killTweensOf(h.tl);
    h.tl.play();
  }, []);

  // Pointer: tap = play; drag up scrubs the first phase and commits past a threshold.
  const drag = useRef<{ y: number; moved: boolean; id: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (phase.current !== "idle") return;
    drag.current = { y: e.clientY, moved: false, id: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current; const h = handle.current;
    if (!d || !h) return;
    const dy = d.y - e.clientY;
    if (!d.moved && Math.abs(dy) < 10) return;
    d.moved = true;
    phase.current = "dragging";
    idle.current?.pause();
    h.tl.pause();
    const range = Math.max(180, window.innerHeight * 0.32);
    const progress = gsap.utils.clamp(0, 1, dy / range);
    h.tl.time(progress * h.liftTime, false);
  };
  const onPointerUp = () => {
    const d = drag.current; const h = handle.current;
    drag.current = null;
    if (!d || !h) return;
    if (!d.moved) { play(); return; }
    const progress = h.tl.time() / h.liftTime;
    if (progress > 0.3) { phase.current = "idle"; play(); }
    else {
      phase.current = "playing";
      gsap.to(h.tl, { time: 0, duration: 0.45, ease: "power2.out", onComplete: () => { phase.current = "idle"; idle.current?.resume(); } });
    }
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && phase.current !== "done") finish(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [finish]);

  const vars: CSSProperties = paletteVars(palette);
  const d = (name: string) => ({ "data-part": name });
  return (
    <div ref={rootRef} className={styles.root} style={vars} data-variant={variant}
      role="dialog" aria-modal="true" aria-label={openLabel}>
      <div {...d("backdrop")} className={styles.backdrop} aria-hidden="true" />
      <div {...d("intro")} className={styles.intro} aria-hidden="true">
        <div className={styles.brand}>{monogram[0]} <i>&amp;</i> {monogram[1]}</div>
        <h2 className={styles.title}>Una invitación <em>especial para ti</em></h2>
      </div>
      <div {...d("stage")} className={styles.stage}>
        <span {...d("groundShadow")} className={styles.groundShadow} aria-hidden="true" />
        <div {...d("rig")} className={styles.rig}>
          <div {...d("float")} className={styles.float}>
            <div {...d("press")} className={styles.press}>
              {variant === "fourfold" ? (
              <div className={styles.envelope} aria-hidden="true">
                <span className={`${styles.face} ${styles.interior}`} />
                <span {...d("interiorShade")} className={styles.interiorShade} />
                {keepsake && <div {...d("keepsake")} className={styles.keepsake}>{keepsake}</div>}
                <div {...d("card")} className={styles.card}>
                  <span {...d("cardPaper")} className={styles.cardPaper} />
                  <span className={styles.cardText}>
                    <span className={styles.kicker} data-card-anchor="kicker">{kicker}</span>
                    <span className={styles.name} data-card-anchor="first">{names[0]}</span>
                    <span className={styles.amp} data-card-anchor="amp">&amp;</span>
                    <span className={styles.name} data-card-anchor="second">{names[1]}</span>
                    <span className={styles.cardDate} data-card-anchor="date">{dateLabel}</span>
                  </span>
                </div>
                {(["T", "B", "L", "R"] as const).map((k) => (
                  <div key={k} {...d(`flap${k}`)} className={`${styles.ffFlap} ${styles[`ff${k}`]}`}>
                    <span className={styles.ffFace}><span className={styles.ffShape} /></span>
                    <span {...d(`shade${k}`)} className={styles.ffShade} />
                    {ornaments && k === "R" && <span {...d("ornamentR")} className={`${styles.ffOrnament} ${styles.ffOrnamentR}`}><Sprig seed={11} /></span>}
                    {ornaments && k === "L" && <span {...d("ornamentL")} className={`${styles.ffOrnament} ${styles.ffOrnamentL}`}><Sprig seed={23} /></span>}
                    {k === "R" && (
                      <div className={styles.ffSeal}>
                        <div {...d("seal")} className={styles.seal}>
                          <span className={styles.waxSingle}><span className={styles.wax}>
                            {emblem ? <span className={styles.emblem}>{emblem}</span> : <span>{monogram}</span>}
                            <span {...d("sheen")} className={styles.sheen} />
                          </span></span>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              ) : (
              <div className={styles.envelope} aria-hidden="true">
                <span className={`${styles.face} ${styles.back}`} />
                <span className={`${styles.face} ${styles.liner}`} />
                <span {...d("linerShade")} className={`${styles.face} ${styles.linerShade}`} />
                <div {...d("card")} className={styles.card}>
                  <span {...d("cardPaper")} className={styles.cardPaper} />
                  <span className={styles.cardText}>
                    <span className={styles.kicker} data-card-anchor="kicker">{kicker}</span>
                    <span className={styles.name} data-card-anchor="first">{names[0]}</span>
                    <span className={styles.amp} data-card-anchor="amp">&amp;</span>
                    <span className={styles.name} data-card-anchor="second">{names[1]}</span>
                    <span className={styles.cardDate} data-card-anchor="date">{dateLabel}</span>
                  </span>
                </div>
                <div {...d("pocket")} className={styles.pocket}>
                  <span className={`${styles.face} ${styles.pocketL}`} />
                  <span className={`${styles.face} ${styles.pocketR}`} />
                  <span className={`${styles.face} ${styles.pocketB}`} />
                  <span {...d("flapCast")} className={`${styles.face} ${styles.flapCast}`} />
                </div>
                <div {...d("flap")} className={styles.flap}>
                  <span className={`${styles.flapFace} ${styles.flapFront}`}><span className={styles.flapFrontShape} /></span>
                  <span className={`${styles.flapFace} ${styles.flapBack}`} />
                  <span {...d("flapShade")} className={styles.flapShade} />
                </div>
                <div className={styles.sealWrap}>
                  <span {...d("sealContact")} className={styles.sealContact} />
                  <span {...d("flash")} className={styles.flash} />
                  <div {...d("seal")} className={styles.seal}>
                    {(["shard1", "shard2", "shard3"] as const).map((s) => (
                      <span key={s} {...d(s)} className={`${styles.shard} ${styles[s]}`}><span className={styles.wax}><span>{monogram}</span></span></span>
                    ))}
                  </div>
                </div>
              </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <div {...d("caption")} className={styles.caption} aria-hidden="true">
        <p className={styles.hint}>{label}</p>
        <span className={styles.rule} />
        <p className={styles.date}>{dateLabel}</p>
      </div>
      <button type="button" className={styles.trigger} aria-label={openLabel}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        onClick={(e) => { if (e.detail === 0) play(); }} />
      <div className={styles.controls}>
        <button type="button" className={styles.skip} onClick={finish}>Ver invitación directamente <span aria-hidden="true">↗</span></button>
      </div>
      <p className={styles.sr} role="status">{status}</p>
    </div>
  );
}
