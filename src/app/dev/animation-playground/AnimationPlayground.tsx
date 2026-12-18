"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { gsap } from "gsap";
import styles from "./playground.module.css";

type Variant = "letter-reveal" | "fold-reveal" | "none";
type Phase = "ready" | "playing" | "complete";
const palettes = {
  olive: { paper: "#e7e2d4", light: "#f6f1e6", ink: "#343c31", wax: "#687253" },
  rose: { paper: "#ead9d5", light: "#fcf0e8", ink: "#523d40", wax: "#93535e" },
  midnight: { paper: "#c9d3db", light: "#ecf0ed", ink: "#283c50", wax: "#425c78" },
};

export function AnimationPlayground() {
  const root = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  const seal = useRef<HTMLButtonElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const running = useRef(false);
  const [variant, setVariant] = useState<Variant>("letter-reveal");
  const [phase, setPhase] = useState<Phase>("complete");
  const [duration, setDuration] = useState(4);
  const [perspective, setPerspective] = useState(1400);
  const [material, setMaterial] = useState(0.5);
  const [palette, setPalette] = useState<keyof typeof palettes>("olive");
  const [reduced, setReduced] = useState(true);
  const colors = palettes[palette];

  function clearTimeline() {
    timeline.current?.revert();
    timeline.current = null;
    running.current = false;
  }

  // No overlay in server HTML/no-JS. A direct content fragment also bypasses it.
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    function sync() {
      clearTimeline();
      setReduced(preference.matches);
      setPhase(preference.matches || window.location.hash ? "complete" : "ready");
    }
    sync();
    preference.addEventListener("change", sync);
    return () => { preference.removeEventListener("change", sync); clearTimeline(); };
  }, []);

  function finish(focus = true) {
    clearTimeline();
    setPhase("complete");
    if (focus) hero.current?.focus({ preventScroll: true });
  }

  function reset(next = variant) {
    clearTimeline();
    setPhase(next === "none" || reduced ? "complete" : "ready");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function play() {
    if (running.current || phase !== "ready" || reduced || variant === "none") return;
    running.current = true;
    setPhase("playing");
    const scope = root.current!;
    const find = (name: string) => scope.querySelector(`[data-part="${name}"]`);
    const t = gsap.timeline({
      defaults: { ease: "power2.inOut" },
      onComplete: () => {
        running.current = false;
        setPhase("complete");
        hero.current?.focus({ preventScroll: true });
      },
    });
    timeline.current = t;
    t.to(seal.current, { scale: 0.97, rotation: -3, duration: 0.14 })
      .to(seal.current, { y: 28, rotation: 9, scale: 1.04, opacity: 0, duration: 0.4 });
    if (variant === "letter-reveal") {
      t.to(find("flap"), { filter: "drop-shadow(1px 14px 12px #242b2420)", duration: 0.6 }, 0.3)
        .to(find("flap"), { rotationX: 178, duration: 0.95 }, 0.3)
        .set(find("flap"), { zIndex: 0 }, 0.82)
        .to(find("letter"), { yPercent: -44, duration: 1.15, ease: "power2.inOut" }, 0.95)
        .to(find("pocket"), { yPercent: 110, duration: 1.15 }, 1.55)
        .to(find("flap"), { yPercent: -110, opacity: 0, duration: 0.9 }, 1.65)
        .to(find("letter"), { yPercent: 0, scaleX: 1 / 0.88, scaleY: 1 / 0.78, borderRadius: 0, duration: 1.2 }, 1.85)
        .to(find("letter-mark"), { opacity: 0, duration: 0.45 }, 2.6)
        .set(find("back"), { opacity: 0 }, 2.8)
        .to(find("letter"), { opacity: 0, duration: 0.8 }, 3.1);
    } else {
      t.to([find("left"), find("right"), find("top"), find("bottom")], { "--shade": 0.18, duration: 1.1, stagger: 0.09 }, 0.35)
        .to(find("left"), { rotationY: -175, duration: 1.5 }, 0.35)
        .to(find("right"), { rotationY: 175, duration: 1.5 }, 0.52)
        .to(find("top"), { rotationX: 175, duration: 1.5, ease: "power1.inOut" }, 0.6)
        .to(find("bottom"), { rotationX: -175, duration: 1.5, ease: "power1.inOut" }, 0.8);
    }
    t.to(find("opening"), { opacity: 0, duration: 0.35 });
    t.timeScale(t.duration() / duration);
  }

  // Resizing/orientation changes, tab interruption and Escape release the surface.
  useEffect(() => {
    const dismiss = () => {
      clearTimeline();
      setPhase("complete");
    };
    const resize = () => { if (running.current) dismiss(); };
    const visibility = () => { if (document.hidden && running.current) dismiss(); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { dismiss(); hero.current?.focus(); } };
    const hash = () => { if (window.location.hash) dismiss(); };
    window.addEventListener("resize", resize);
    window.addEventListener("hashchange", hash);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("hashchange", hash);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("keydown", key);
    };
  }, []);

  const active = phase !== "complete" && variant !== "none" && !reduced;
  const vars = {
    "--paper": colors.paper, "--light": colors.light, "--ink": colors.ink,
    "--wax": colors.wax, "--depth": `${perspective}px`, "--material": material,
  } as CSSProperties;

  return (
    <div ref={root} className={styles.lab} style={vars} data-phase={phase} data-variant={variant}>
      <main>
        <section ref={hero} id="invitation-content" tabIndex={-1} className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.rule} aria-hidden="true" />
          <p className={styles.eyebrow}>Una historia de papel</p>
          <svg className={styles.botanical} viewBox="0 0 160 160" fill="none" aria-hidden="true">
            <path d="M80 150C55 115 106 72 79 10M79 115C36 112 24 77 29 64C64 66 77 87 79 115ZM81 90C122 91 139 60 132 41C100 45 84 63 81 90ZM81 53C50 49 44 29 49 15C71 19 80 33 81 53Z" stroke="currentColor" strokeWidth="1" />
          </svg>
          <h1 id="hero-title">Alma <em>&</em> Bruno</h1>
          <p className={styles.heroCopy}>Las cosas bonitas<br />empiezan con un pequeño gesto.</p>
          <span className={styles.heroFoot}>Muestra ficticia · Sin datos de un evento real</span>
        </section>
        <section className={styles.notes} aria-label="Información del laboratorio">
          <p>Estudio de aperturas · Nº 333</p>
          <h2>El papel es el escenario.</h2>
          <p>Dos gestos, un mismo destino. Usa el laboratorio para comparar la carta que emerge con el papel que se despliega.</p>
          <p>Demostración sintética. Fecha y lugar no aplican. Sin RSVP ni publicación.</p>
        </section>
      </main>

      <div data-part="opening" className={styles.opening} hidden={!active}>
        <div className={styles.geometry} aria-hidden="true">
          {variant === "letter-reveal" ? <>
            <div data-part="back" className={styles.envelopeBack} />
            <div data-part="letter" className={styles.letter}>
              <span data-part="letter-mark">A / B</span>
            </div>
            <div data-part="pocket" className={styles.pocket}>
              <svg viewBox="0 0 1000 1000" preserveAspectRatio="none">
                <path d="M0 0L560 500L0 1000Z" fill="var(--paper)" />
                <path d="M1000 0L440 500L1000 1000Z" fill="var(--paper)" />
                <path d="M0 1000L0 920L500 430L1000 920L1000 1000Z" fill="var(--light)" />
                <path d="M0 0L500 450L1000 0M0 920L500 430L1000 920" fill="none" stroke="var(--ink)" strokeOpacity=".13" />
              </svg>
            </div>
            <div data-part="flap" className={styles.flap}><svg viewBox="0 0 1000 1000" preserveAspectRatio="none"><path d="M0 0H1000L500 1000Z" fill="var(--paper)" stroke="var(--ink)" strokeOpacity=".1" /></svg></div>
          </> : <>
            <div data-part="top" className={`${styles.fold} ${styles.top}`} />
            <div data-part="bottom" className={`${styles.fold} ${styles.bottom}`} />
            <div data-part="left" className={`${styles.fold} ${styles.left}`} />
            <div data-part="right" className={`${styles.fold} ${styles.right}`} />
          </>}
        </div>
        <div className={styles.openingCopy} aria-hidden="true">
          <span>Correspondencia íntima</span><span>Para ti, con cariño</span>
        </div>
        <button ref={seal} className={styles.seal} onClick={play} aria-label="Abrir invitación" aria-disabled={phase === "playing"}>
          <span aria-hidden="true">A<span className={styles.sealSlash}>/</span>B</span>
        </button>
        <p className={styles.hint}>{phase === "playing" ? "El papel guarda una historia" : "Toca el sello para abrir"}</p>
        <a className={styles.skip} href="#invitation-content" onClick={() => finish()}>Omitir · Ver contenido</a>
      </div>

      <aside className={styles.controls} aria-label="Controles del laboratorio">
        <details>
          <summary>Laboratorio <span aria-hidden="true">↗</span></summary>
          <div className={styles.settings}>
            <p>Animation Playground · Solo desarrollo</p>
            <label>Experiencia<select value={variant} onChange={(e) => { const next = e.target.value as Variant; setVariant(next); reset(next); }}>
              <option value="letter-reveal">letter-reveal · Sobre y carta</option><option value="fold-reveal">fold-reveal · Papel plegado</option><option value="none">none · Sin apertura</option>
            </select></label>
            <label>Duración · {duration} s<input type="range" min="2" max="8" step="0.5" value={duration} onChange={(e) => { setDuration(Number(e.target.value)); reset(); }} /></label>
            <label>Perspectiva · {perspective} px<input type="range" min="700" max="2200" step="100" value={perspective} onChange={(e) => { setPerspective(Number(e.target.value)); reset(); }} /></label>
            <label>Textura y sombra<input type="range" min="0" max="1" step="0.1" value={material} onChange={(e) => setMaterial(Number(e.target.value))} /></label>
            <label>Paleta<select value={palette} onChange={(e) => setPalette(e.target.value as keyof typeof palettes)}><option value="olive">Oliva y lino</option><option value="rose">Rosa y marfil</option><option value="midnight">Tinta y niebla</option></select></label>
            <div className={styles.actions}><button onClick={play} disabled={phase !== "ready" || reduced || variant === "none"}>Reproducir</button><button onClick={() => reset()} disabled={variant === "none" || reduced}>Reiniciar</button><button onClick={() => finish()}>Ver contenido</button></div>
            <p role="status">{reduced ? "Movimiento reducido · Contenido directo" : `Estado: ${phase}`}</p>
          </div>
        </details>
      </aside>
      <noscript><p className={styles.noScript}>Sin JavaScript: el contenido completo está disponible. Las aperturas son opcionales.</p></noscript>
    </div>
  );
}
