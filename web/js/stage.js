import { computeTimeLeft,               } from "./useCountdown.js";

import { lastReply, REPLY_EVENT,            } from "./reply.js";

export { REPLY_EVENT,            } from "./reply.js";

/** What the engine itself needs from the answers of any event. */











                                                                                                                                                            



























/** The scene of each section. A wedding has other sections than an XV. */


const clamp = (value        , low = 0, high = 1) => Math.min(high, Math.max(low, value));

function fit(element             , { width, height, max, min = 15 }                                                              ) {
  element.style.maxWidth = `${width}px`;
  for (let size = max; ; size = Math.max(min, size * 0.95)) {
    element.style.fontSize = `${size.toFixed(1)}px`;
    if (element.scrollWidth <= Math.ceil(width) && element.offsetHeight <= height) return size;
    if (size <= min) return 0;
  }
}

/**
 * Turns the readable page into the staged invitation. It is an enhancement: if
 * it never runs, or the screen is too short, the page stays as the server sent
 * it. Only the scenes near the screen exist, so a long invitation does not fill
 * the memory of a simple phone. Returns how to undo it.
 */
export function mountScenes                                                      (root             , scenes               , facts   )             {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, stop = new AbortController(), listen = { signal: stop.signal, passive: true };
  const parts = [...root.querySelectorAll             ("[data-scene]")].map((section) => ({
    section, stage: section.firstElementChild               , scene: scenes[section.dataset.scene      ],
    view: null                    , undo: []                     , styled: new Set             (), target: 0, shown: -1,
  }));

  // `--action-space` is what a fixed button of the page around takes at the bottom, as in the public demos.
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;width:0;height:100vh;height:calc(100svh - var(--action-space, 0px));visibility:hidden;pointer-events:none";
  root.append(probe);
  let W = 0, H = 0, full = 0, frame = 0, last = 0, opened = 0, resizing = 0, reply               = null;

  const style = (part      , element             , styles                              ) => {
    if (!part.styled.has(element)) {
      const before = element.getAttribute("style");
      part.styled.add(element);
      part.undo.push(() => { if (before === null) element.removeAttribute("style"); else element.setAttribute("style", before); });
    }
    Object.assign(element.style, styles);
  };
  const mount = (part      ) => {
    if (part.view) return;
    const { stage, section } = part, signature = section.querySelector             ("[data-signature]");
    // A very long answer lowers the letter of its whole section before the scene places anything.
    for (let size = 1; size > 0.77; size -= 0.04) { style(part, stage, { fontSize: `${size}em` }); if (stage.scrollHeight <= stage.clientHeight) break; }
    const add =                    (node   , front = false) => {
      if (!node.hasAttribute("aria-hidden")) node.setAttribute("aria-hidden", "true");
      if (front) stage.append(node); else stage.prepend(node);
      part.undo.push(() => { if (node instanceof HTMLCanvasElement) node.width = node.height = 0; node.remove(); });
      return node;
    };
    part.view = part.scene?.mount({
      facts, stage, W, H, full, still, signature, add,
      photo: root.querySelector                  ("img[data-photo]"),
      text: (key) => stage.querySelector             (`[data-t="${key}"]`),
      style: (element, styles) => { if (element) style(part, element               , styles); },
      fit: (element, box) => { if (!element) return box.max; style(part, element               , {}); return fit(element               , box); },
      written: ({ x, y, w, h }) => { const mark = add(document.createElement("span")); mark.dataset.written = ""; mark.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;pointer-events:none`; },
      canvas: (front) => {
        const canvas = document.createElement("canvas"), scale = Math.min(2, devicePixelRatio || 1);
        canvas.width = Math.round(W * scale); canvas.height = Math.round(full * scale);
        canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
        const context = add(canvas, front).getContext("2d") ;
        context.scale(scale, scale);
        return context;
      },
    }) ?? {};
    part.view.advance?.(Math.max(0, part.shown));
    tick(part);
    if (reply) part.view.reply?.({ ...reply, settled: true });
  };
  const unmount = (part      ) => { part.undo.reverse().forEach((restore) => restore()); part.undo = []; part.styled.clear(); part.view = null; };
  const tick = (part      ) => {
    const left = computeTimeLeft(facts.start);
    if (!left) return;
    for (const unit of part.stage.querySelectorAll             ("[data-unit]")) unit.textContent = String(left[unit.dataset.unit          ]);
    part.view?.tick?.(left);
  };
  const onScreen = (part      ) => { const { top, bottom } = part.section.getBoundingClientRect(); return top < full && bottom > 0; };

  const update = () => {
    // On a phone lying down there is no stage: a scroll must not mount scenes over the readable page.
    if (root.dataset.live === undefined) return;
    for (const part of parts) {
      const { top, bottom, height } = part.section.getBoundingClientRect(), travel = height > full * 1.3 ? height - full : -H * 0.04;
      if (top < full * 2 && bottom > -full) mount(part); else if (top > full * 3.5 || bottom < -full * 2.5) unmount(part);
      if (!still && !part.scene?.opening) part.target = clamp((H * 0.72 - top) / (H * 0.72 + travel));
    }
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(animate); }
  };
  const animate = (now        ) => {
    const ease = 1 - Math.exp(-clamp(now - last, 0, 64) / 140);
    let moving = false;
    last = now;
    for (const part of parts) {
      const opening = part.scene?.opening;
      if (opening && !still && part.shown < 1) {
        opened ||= now;
        const t = clamp((now - opened) / opening);
        part.target = part.shown = t * t * (3 - 2 * t);
        part.view?.advance?.(part.shown);
        moving = true;
        continue;
      }
      const left = part.target - part.shown;
      if (Math.abs(left) < 0.0004) continue;
      part.shown = Math.abs(left) < 0.002 || !part.view ? part.target : Math.max(0, part.shown) + (part.target - Math.max(0, part.shown)) * ease;
      part.view?.advance?.(part.shown);
      moving = true;
    }
    frame = moving ? requestAnimationFrame(animate) : 0;
  };
  const clear = () => { cancelAnimationFrame(frame); frame = 0; parts.forEach(unmount); };
  const build = () => {
    clear();
    W = root.clientWidth; H = probe.clientHeight;
    if (W < 300 || H < 480) { delete root.dataset.live; return; }
    root.dataset.live = "";
    for (const { section, scene } of parts) section.style.setProperty("--screens", String(still ? 1 : typeof scene?.screens === "function" ? scene.screens(facts) : scene?.screens ?? 1));
    full = Math.max(H, parts[0].stage.clientHeight);
    if (still) for (const part of parts) part.target = part.shown = 1;
    update();
  };

  const photo = root.querySelector                  ("img[data-photo]");
  const ready = Promise.allSettled([document.fonts.ready, photo?.decode()]);
  Promise.race([ready, new Promise((resolve) => setTimeout(resolve, 4000))]).then(() => {
    if (stop.signal.aborted) return;
    reply = lastReply(root);
    build();
    addEventListener("scroll", update, listen);
    addEventListener("resize", () => {
      clearTimeout(resizing);
      // The browser bar and the keyboard change the height; only a real change builds again.
      resizing = window.setTimeout(() => { if (root.clientWidth !== W || (Math.abs(probe.clientHeight - H) > 120 && !root.querySelector("input:focus"))) build(); }, 250);
    }, listen);
    root.addEventListener(REPLY_EVENT, (event) => { reply = (event                      ).detail; for (const part of parts) part.view?.reply?.(reply); }, listen);
  });
  const second = setInterval(() => { if (!document.hidden) for (const part of parts) if (onScreen(part)) tick(part); }, 1000);

  return () => {
    stop.abort(); clearInterval(second); clearTimeout(resizing); clear(); probe.remove();
    delete root.dataset.live;
    for (const { section } of parts) section.style.removeProperty("--screens");
  };
}
